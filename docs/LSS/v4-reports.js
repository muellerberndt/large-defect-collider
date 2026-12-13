// The v4 report pages. Their content is the static frame of v4-report-layout.js; this
// view adds the journal search and download and opens a linked entry.
function showLinked(root) {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && root.querySelector('[id="' + CSS.escape(id) + '"]');
  if (target) target.scrollIntoView({block: 'start'});
}

function journal(root) {
  const filter = root.querySelector('#filter');
  const entries = [...root.querySelectorAll('#entries article.entry')];
  const notes = [...root.querySelectorAll('#research-notes article.entry')];
  const count = root.querySelector('#count');
  const base = count.textContent.split(' · ').pop();
  const render = () => {
    const terms = filter.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const keep = (a) => terms.every((t) => a.textContent.toLowerCase().includes(t));
    let replays = 0, kept = 0;
    for (const a of entries) replays += Number(!(a.hidden = !keep(a)));
    for (const a of notes) kept += Number(!(a.hidden = !keep(a)));
    root.querySelector('#research-notes').hidden = !kept;
    count.textContent = replays + ' experiment' + (replays === 1 ? '' : 's') + ' · ' + kept + ' research note' + (kept === 1 ? '' : 's') + ' · ' + base;
  };
  filter.addEventListener('input', render);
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
}

export function showReport(root, page) {
  if (page === 'journal.html') journal(root);
  addEventListener('hashchange', () => showLinked(root));
  showLinked(root);
}
