#!/usr/bin/env node
// Writes the masthead, the law switch and the head block into every page from the law
// register, and writes the pages of each law that has its own folder.
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {LAWS,SITE,lawPages,pageHref} from '../docs/LSS/laws.js';
import {headBlock,lawPage,masthead,banner} from '../docs/LSS/site-masthead.js';
import {manual} from '../docs/LSS/manual.js';

// The static page frames of each law that has its own folder, keyed by law id.
const FRAMES = {
  reciprocal_seam_v4: (await import('../docs/LSS/v4-frames.js')).frames,
  reciprocal_seam_v5: (await import('../docs/LSS/v5-frames.js')).frames,
};

const usage = `node tools/site-pages.mjs [--check]

Writes the masthead, the law switch and the head block of every page from docs/LSS/laws.js.
The default law's pages are the top-level docs/*.html: the tool replaces their
<!-- site:head --> block and their <header class="mast" data-site="masthead">. Every other
law's pages are written whole into its folder, such as docs/v4/, with the static frame
that the law registers for the page (docs/LSS/v4-frames.js).
  --check   Write nothing. Exit 1 and name each page that differs.`;

const docs = new URL('../docs/', import.meta.url);
const HEAD = /<!-- site:head -->[\s\S]*?<!-- \/site:head -->/;
const MAST = /<header class="mast" data-site="masthead">[\s\S]*?<\/header>/;
const BAR = /\n?<div class="law-bar" data-site="law-bar"[\s\S]*?<\/div>/;

// The page as the register writes it.
export function expected(law, page, current) {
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

// Every page of every law: [law, file name, URL].
export function sitePages() {
  return LAWS.flatMap(law => lawPages(law).map(page => [law, page, new URL(SITE[law.id].folder + page, docs)]));
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log(usage); process.exit(0); }
  const check = args.includes('--check');
  const stale = [];
  for (const [law, page, url] of sitePages()) {
    const current = existsSync(url) ? readFileSync(url, 'utf8') : '';
    if (!current && !SITE[law.id].folder && page !== 'help.html') throw new Error(`the register names a missing page ${page}`);
    const html = expected(law, page, current);
    if (html === current) continue;
    stale.push(SITE[law.id].folder + page);
    if (!check) { mkdirSync(new URL('.', url), {recursive: true}); writeFileSync(url, html); }
  }
  const total = sitePages().length;
  if (check && stale.length) {
    console.error(`site pages out of date: ${stale.join(', ')}. Run node tools/site-pages.mjs.`);
    process.exit(1);
  }
  console.log(check ? `site pages: ${total} up to date` : `site pages: wrote ${stale.length} of ${total}`);
}
