// The list of experiments, written from the registry of the player's views.
import {groups, views, entryHref} from './registry.js';
import {autoPlayBox} from './view-kit.js';

const root = document.getElementById('groups');
const make = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
};

function runs(entry) {
  if (entry.runs?.length) return (entry.runs.length === 1 ? 'Run ' : 'Runs ') + entry.runs.join(', ');
  if (entry.bank) return 'Settled opening of ' + entry.bank;
  return entry.source ?? 'Settled in this browser';
}

root.before(autoPlayBox(null, 'Auto-play each experiment from its start when it opens').label);

root.replaceChildren(...groups.map(group => {
  const items = views.flatMap(view => view.entries
    .filter(entry => entry.group === group.id)
    .map(entry => make('li', {'data-view': view.name},
      make('div', {class: 'ask'}, make('a', {href: entryHref(view, entry)},
        ...(entry.rows ?? []).map(row => make('span', {class: 'ow-tag', text: '[' + row + '] '})), entry.question),
        ...(entry.links ?? []).map(([label, params]) =>
          make('a', {class: 'arm', href: entryHref(view, {params}), text: label}))),
      make('span', {class: 'runs', text: runs(entry)}))));
  return make('section', {class: 'group', 'aria-labelledby': 'group-' + group.id},
    make('h2', {id: 'group-' + group.id, text: group.title}),
    make('p', {class: 'note', text: group.note}),
    make('ul', {class: 'questions'}, ...items));
}));
