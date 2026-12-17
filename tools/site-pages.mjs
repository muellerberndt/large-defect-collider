#!/usr/bin/env node
// Writes the masthead, the bar under it and the head block into every page from the law
// register, writes the pages of each law that has its own folder, and writes the entry page
// at the root address.
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {LAWS,SITE,lawPages,pageFile,pageHref} from '../docs/LSS/laws.js';
import {headBlock,lawPage,masthead,banner,entryPage} from '../docs/LSS/site-masthead.js';
import {manual} from '../docs/LSS/manual.js';

// The static page frames of each law that has its own folder, keyed by law id.
const FRAMES = {
  reciprocal_seam_v4: (await import('../docs/LSS/v4-frames.js')).frames,
  reciprocal_seam_v5: (await import('../docs/LSS/v5-frames.js')).frames,
};

const usage = `node tools/site-pages.mjs [--check]

Writes the masthead, the bar under it and the head block of every page from docs/LSS/laws.js.
The pages of the reciprocal seam law are written whole into docs/v5/, with the static frames
of docs/LSS/v5-frames.js, and docs/index.html is the entry page that opens the landing. The
archived pages are the other top-level docs/*.html, where the tool replaces the
<!-- site:head --> block, the <header class="mast" data-site="masthead"> and the bar, and
docs/v4/, which it writes whole with docs/LSS/v4-frames.js.
  --check   Write nothing. Exit 1 and name each page that differs.`;

const docs = new URL('../docs/', import.meta.url);
const HEAD = /<!-- site:head -->[\s\S]*?<!-- \/site:head -->/;
const MAST = /<header class="mast" data-site="masthead">[\s\S]*?<\/header>/;
const BAR = /\n?<div class="law-bar" data-site="law-bar"[\s\S]*?<\/div>/;

// The page as the register writes it. A page without a law is the entry page.
export function expected(law, page, current) {
  if (!law) return entryPage();
  if (SITE[law.id].folder) return lawPage(law, page, FRAMES[law.id]?.[page] ?? null);
  if (page === 'help.html') return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#060a08"><title>Manual · ${law.label} · Large Defect Collider</title>
<link rel="canonical" href="https://ldc.floatingpragma.ai/help.html"><link rel="icon" href="favicon.svg?v=8" type="image/svg+xml">
<link rel="stylesheet" href="LSS/player.css"><link rel="stylesheet" href="LSS/manual.css">
${headBlock(law, page)}
<script type="module" src="LSS/law-context.js"></script>
</head><body>
${masthead(law, page)}
${banner(law, page)}
<main class="manual">${manual.replaceAll('href="./"', `href="${pageHref(law, law, 'index.html')}"`)}</main>
</body></html>
`;
  if (!HEAD.test(current)) throw new Error(`${page} has no <!-- site:head --> block`);
  if (!MAST.test(current)) throw new Error(`${page} has no <header class="mast" data-site="masthead">`);
  const bar = banner(law, page);
  let html = current.replace(HEAD, () => headBlock(law, page)).replace(MAST, () => masthead(law, page)).replace(BAR, '');
  if (bar) html = html.replace(MAST, header => header + '\n' + bar);
  return html;
}

// Every page of every law and the entry page, which has none: [law, page name, URL].
export function sitePages() {
  return [[null, 'index.html', new URL('index.html', docs)]].concat(
    LAWS.flatMap(law => lawPages(law).map(page => [law, page, new URL(SITE[law.id].folder + pageFile(law, page), docs)])));
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log(usage); process.exit(0); }
  const check = args.includes('--check');
  const stale = [];
  for (const [law, page, url] of sitePages()) {
    const current = existsSync(url) ? readFileSync(url, 'utf8') : '';
    if (!current && law && !SITE[law.id].folder && page !== 'help.html') throw new Error(`the register names a missing page ${page}`);
    const html = expected(law, page, current);
    if (html === current) continue;
    stale.push(url.pathname.slice(docs.pathname.length));
    if (!check) { mkdirSync(new URL('.', url), {recursive: true}); writeFileSync(url, html); }
  }
  const total = sitePages().length;
  if (check && stale.length) {
    console.error(`site pages out of date: ${stale.join(', ')}. Run node tools/site-pages.mjs.`);
    process.exit(1);
  }
  console.log(check ? `site pages: ${total} up to date` : `site pages: wrote ${stale.length} of ${total}`);
}
