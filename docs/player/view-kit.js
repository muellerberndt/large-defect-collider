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
