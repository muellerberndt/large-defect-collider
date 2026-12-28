// Shared pieces of the player's views: style sheets, classic data scripts, links
// between views and the frame of a view that fills the page.

const sheets = new Map(), scripts = new Map();

function once(cache, href, make) {
  const url = new URL(href, import.meta.url).href;
  if (!cache.has(url)) cache.set(url, new Promise((resolve, reject) => make(url, resolve, reject)));
  return cache.get(url);
}

// A style sheet of a view, added to the head once.
export function loadStyle(href) {
  return once(sheets, href, (url, resolve, reject) => {
    if ([...document.querySelectorAll('link[rel=stylesheet]')].some(link => link.href === url)) return resolve();
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.onload = () => resolve();
    link.onerror = () => reject(new Error('Cannot read ' + href + '. Serve the docs folder over HTTP.'));
    document.head.append(link);
  });
}

// A data file written as a classic script. It runs once and defines its records globally.
export function loadScript(href) {
  return once(scripts, href, (url, resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Cannot read ' + href + '. Serve the docs folder over HTTP.'));
    document.head.append(script);
  });
}

// The address of a view with its own parameters. The default view needs no name.
export function viewLink(name, params = {}) {
  const url = new URL(location.href);
  url.hash = '';
  url.search = '';
  if (name && name !== 'settle') url.searchParams.set('view', name);
  for (const [key, value] of Object.entries(params)) {
    if (key !== 'view' && value != null && value !== '') url.searchParams.set(key, String(value));
  }
  return url;
}

// The parameters a view received, as URLSearchParams.
export function paramsOf(options = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options)) {
    if (key !== 'view' && value != null && typeof value !== 'object' && typeof value !== 'function') params.set(key, String(value));
  }
  return params;
}

// A view that fills the page. Its markup goes into the root, which takes the view's id and
// classes while it is mounted. The data scripts load first; start() runs once they are read
// and may return a function that stops the view.
export function mountPage(root, {id, className, markup, scripts: needs = [], start}) {
  if (!root) throw new Error('The view needs an element to mount in');
  const saved = {id: root.id, className: root.className};
  if (id) root.id = id;
  if (className) root.classList.add(...className.split(/\s+/).filter(Boolean));
  root.insertAdjacentHTML('beforeend', markup);
  let alive = true, stop = null;
  Promise.all(needs.map(loadScript))
    .then(() => { if (alive) stop = start() ?? null; })
    .catch(error => {
      if (!alive) return;
      console.error(error);
      const note = document.createElement('p');
      note.className = 'alert';
      note.setAttribute('role', 'alert');
      note.textContent = error.message;
      root.prepend(note);
    });
  return {
    destroy() {
      alive = false;
      if (typeof stop === 'function') stop();
      root.replaceChildren();
      root.id = saved.id;
      root.className = saved.className;
    },
  };
}

// Auto-run. One checkbox, remembered in this browser, runs a view from its first step when the
// view opens. Every view opens at its first step and runs on by itself unless the reader has
// switched auto-run off, or asks the system for reduced motion and has not switched it on.
const AUTO_RUN = 'ldc-autorun';

export function autoRunChosen() {
  try {
    const stored = localStorage.getItem(AUTO_RUN);
    if (stored) return stored === 'on';
  } catch { /* storage unavailable */ }
  return !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// The checkbox alone, for a view with its own Play button. onChange receives the new choice.
export function autoRunBox(onChange, text = 'Auto-run') {
  const label = document.createElement('label');
  label.className = 'autorun';
  label.title = 'Run each experiment from its start when it opens. This browser remembers the choice.';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = autoRunChosen();
  box.addEventListener('change', () => {
    try { localStorage.setItem(AUTO_RUN, box.checked ? 'on' : 'off'); } catch { /* storage unavailable */ }
    onChange?.(box.checked);
    dispatchEvent(new CustomEvent(AUTO_RUN, {detail: {on: box.checked, from: box}}));
  });
  // Another checkbox of the same page shows the same choice; switching it off stops this view too.
  addEventListener(AUTO_RUN, ({detail}) => {
    if (detail.from === box || !label.isConnected || box.checked === detail.on) return;
    box.checked = detail.on;
    if (!detail.on) onChange?.(false);
  });
  label.append(box, text);
  return {label, box};
}

// Auto-run of a view whose steps run from first to last(). at() gives the step shown and go(i)
// shows step i. The view places the label with its controls and calls start() once its first
// step is on the page. A short sequence moves one step every delay milliseconds; a long one
// moves several steps at a time and ends in about a minute. A step the reader chooses meanwhile
// becomes the place the run continues from.
export function autoRun({first = 0, last, at, go, delay = 1500, whole = 60000}) {
  let timer = 0;
  const {label, box} = autoRunBox(on => {
    if (!on) return stop();
    if (at() >= last()) go(first);
    start();
  });
  function stop() {
    clearTimeout(timer);
    timer = 0;
  }
  function start() {
    stop();
    if (!box.checked) return;
    const steps = Math.max(1, last() - first);
    const wait = Math.max(40, Math.min(delay, whole / steps));
    const stride = Math.max(1, Math.ceil(steps * wait / whole));
    const tick = () => {
      timer = 0;
      if (!box.checked || !label.isConnected) return;
      const end = last(), now = at();
      if (now >= end) return;
      go(Math.min(end, now + stride));
      if (at() < end) timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, wait);
  }
  // A view without controls at its top places the checkbox in a row of its own beside its steps.
  function row() {
    const div = document.createElement('div');
    div.className = 'autorun-row';
    div.append(label);
    return div;
  }
  return {label, row, start, stop, get on() { return box.checked; }};
}
