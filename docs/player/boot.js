// The player: read ?view=<name>, load the view's style sheets and module, and mount it.
import {viewNamed, optionsOf} from './registry.js';
import {loadStyle} from './view-kit.js';

const main = document.getElementById('main');
const query = new URLSearchParams(location.search);
const view = viewNamed(query.get('view'));

function missing(text) {
  main.replaceChildren();
  main.insertAdjacentHTML('beforeend', '<h1>Large Defect Collider</h1><p class="lede"></p>' +
    '<p class="lede"><a href="experiments.html">Open the list of experiments</a></p>');
  main.querySelector('p').textContent = text;
}

if (!view) {
  missing('The player has no view named “' + query.get('view') + '”.');
} else {
  if (view.name !== 'settle') document.title = view.title + ' · Large Defect Collider';
  try {
    await Promise.all(view.css.map(loadStyle));
    const {mount} = await import(view.module);
    main.replaceChildren();
    globalThis.ldcView = mount(main, optionsOf(view, query));
  } catch (error) {
    console.error(error);
    missing('This view could not load. ' + error.message);
  }
}
