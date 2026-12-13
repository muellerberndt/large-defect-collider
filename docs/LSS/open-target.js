// A link to a paragraph inside a folded account opens the fold and shows the paragraph.
function reveal() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (!target) return;
  let opened = false;
  for (let node = target; node; node = node.parentElement) {
    if (node.tagName === 'DETAILS' && !node.open) { node.open = true; opened = true; }
  }
  if (opened) target.scrollIntoView();
}
reveal();
addEventListener('hashchange', reveal);
