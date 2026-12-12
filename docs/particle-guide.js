import { mountHeader } from './LSS/player-shell.js';
mountHeader('Particles');
const chapters = document.querySelector('#chapters');
const small = matchMedia('(max-width: 830px)');
const guides = Array.from(document.querySelectorAll('.group-guide'));
for (const link of document.querySelectorAll('a[href^="particles-"], a[href^="standard-model.html"]'))
  link.search = location.search;
function show() {
  const current = guides.find((panel) => panel.id === location.hash.slice(1)) || guides[0];
  guides.forEach((panel) => (panel.hidden = panel !== current));
  for (const a of chapters.querySelectorAll('a')) {
    if (a.hash.slice(1) === current.id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  chapters.open = !small.matches;
  const heading = current.querySelector('h2');
  document.title = heading.textContent + ' · Particle guide · Large Defect Collider';
  heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
small.addEventListener('change', () => (chapters.open = !small.matches));
addEventListener('hashchange', show);
show();
