// The v4 report pages. Their content is the static frame of v4-report-layout.js; this
// view adds the journal search, pages and download, and opens a linked entry.
function showLinked(root, reveal) {
  let id = '';
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const target = id && root.querySelector('[id="' + CSS.escape(id) + '"]');
  if (!target) return;
  // The journal first shows the page that holds the entry; a research note opens its fold.
  const article = target.closest('article.entry');
  if (reveal && article) reveal(article);
  article?.querySelector(':scope > details')?.setAttribute('open', '');
  for (let node = target; node && node !== root; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true;
  target.scrollIntoView({block: 'start'});
}

// One page selector per list, above and below it, as on the v3 journal. A selector is kept
// from one render to the next, so a keyboard keeps its focus.
function pagers(navs, pages, current, name, choose) {
  for (const nav of navs) {
    nav.hidden = pages === 1;
    if (nav.hidden) continue;
    let select = nav.querySelector('select');
    if (!select) {
      select = document.createElement('select');
      select.setAttribute('aria-label', name === 'Page' ? 'Journal page' : 'Research note page');
      nav.append(select);
    }
    if (select.options.length !== pages)
      select.replaceChildren(...Array.from({length: pages}, (_, i) => new Option(name + ' ' + (i + 1) + ' of ' + pages)));
    select.selectedIndex = current;
    select.onchange = () => choose(select.selectedIndex);
  }
}

function journal(root) {
  const filter = root.querySelector('#filter');
  const entries = [...root.querySelectorAll('#entries article.entry')];
  const notes = [...root.querySelectorAll('#research-notes article.entry')];
  const count = root.querySelector('#count');
  const noteCount = root.querySelector('.note-count');
  const base = count.textContent.split(' · ').pop();
  const pageSize = 8, notePageSize = 25;
  let page = 0, notePage = 0;
  const render = (anchor) => {
    const terms = filter.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const keep = (a) => a === anchor || terms.every((t) => a.textContent.toLowerCase().includes(t));
    const shown = entries.filter(keep), shownNotes = notes.filter(keep);
    const pages = Math.max(1, Math.ceil(shown.length / pageSize));
    const notePages = Math.max(1, Math.ceil(shownNotes.length / notePageSize));
    page = shown.includes(anchor) ? Math.floor(shown.indexOf(anchor) / pageSize) : Math.min(page, pages - 1);
    notePage = shownNotes.includes(anchor) ? Math.floor(shownNotes.indexOf(anchor) / notePageSize) : Math.min(notePage, notePages - 1);
    const visible = new Set([...shown.slice(page * pageSize, (page + 1) * pageSize), ...shownNotes.slice(notePage * notePageSize, (notePage + 1) * notePageSize)]);
    for (const a of [...entries, ...notes]) a.hidden = !visible.has(a);
    root.querySelector('#research-notes').hidden = !shownNotes.length;
    count.textContent = shown.length + ' experiment' + (shown.length === 1 ? '' : 's') + ' · ' + shownNotes.length + ' research note' + (shownNotes.length === 1 ? '' : 's') + ' · ' + base;
    const first = notePage * notePageSize;
    noteCount.textContent = shownNotes.length + ' note' + (shownNotes.length === 1 ? '' : 's') + (terms.length ? (shownNotes.length === 1 ? ' matches' : ' match') + ' the search' : '') +
      (notePages > 1 ? ' · ' + (first + 1) + '–' + Math.min(first + notePageSize, shownNotes.length) + ' shown' : '');
    pagers(root.querySelectorAll('.journal-pages'), pages, page, 'Page', (i) => { page = i; render(); root.querySelector('#entries').scrollIntoView({block: 'start'}); });
    pagers(root.querySelectorAll('.note-pages'), notePages, notePage, 'Notes page', (i) => { notePage = i; render(); root.querySelector('#research-notes').scrollIntoView({block: 'start'}); });
  };
  filter.addEventListener('input', () => { page = 0; notePage = 0; render(); });
  root.querySelector('#journal-download').onclick = () => {
    const read = (a) => ({
      id: a.id,
      heading: a.querySelector('h3').textContent,
      scope: a.querySelector('.technical').textContent,
      observations: [...a.querySelectorAll('p')].map((p) => p.textContent),
      sources: [...a.querySelectorAll('a')].map((x) => ({title: x.textContent, url: x.href})),
    });
    const blob = new Blob([JSON.stringify({law: 'reciprocal_seam_v4', release: base, experiments: entries.map(read), notes: notes.map(read)}, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.download = 'collider-journal-v4.json';
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  render();
  return render;
}

export function showReport(root, page) {
  const reveal = page === 'journal.html' ? journal(root) : null;
  addEventListener('hashchange', () => showLinked(root, reveal));
  showLinked(root, reveal);
}
