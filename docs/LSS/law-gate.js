// The law gate. A classic script in the head of every page, so it runs before the body is
// parsed and nothing of the page paints first. Each law has its own pages: the default law
// the top-level pages, every other law its folder, such as /v4/. A link with ?law=NAME to
// a page of another law goes to that law's counterpart of the page, which the head names
// in <link rel="alternate" data-law>. Every other parameter and the hash are kept, so
// /?law=reciprocal_seam_v4&home=1 opens /v4/?home=1. On a player the parameter of a
// replay names its law, with or without ?law=. An unknown name keeps the page
// hidden until law-context.js shows its notice. On a narrow screen, where the masthead
// nav scrolls, the gate also brings the current section into view.
(function () {
  var params = new URLSearchParams(location.search);
  var explicit = params.get('law');
  var name = explicit;
  var own = document.querySelector('meta[name="ldc-law"]');
  var links = document.querySelectorAll('link[rel="alternate"][data-law]');
  var mine = function (law) { return own && (law === own.content || law === own.getAttribute('data-alias')); };
  document.addEventListener('DOMContentLoaded', function () {
    var current = document.querySelector('header.mast nav [aria-current]');
    var nav = current && current.parentNode;
    if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = current.offsetLeft - nav.offsetLeft - 16;
  });
  // The law switch keeps the reading in view: both laws share the catalogue keys and the
  // particle ids, so the hash goes along. A player keeps its own replay instead.
  if (own && !own.hasAttribute('data-replays')) document.addEventListener('click', function (event) {
    var a = event.target.closest && event.target.closest('.law-switch a[data-law]');
    if (a && location.hash) a.hash = location.hash;
  }, true);
  // On a player, a replay names its law: ?experiment= and ?setup= open v3 replays, ?home=
  // and ?replay= v4 replays. The link goes to the player of the law that recorded the replay.
  var names = function (node) { return (node.getAttribute('data-replays') || '').split(' ').filter(Boolean); };
  var named = function (node) { return names(node).some(function (key) { return params.has(key); }); };
  if (own && named(own)) name = own.content;
  else for (var j = 0; j < links.length; j++) if (named(links[j])) { name = links[j].getAttribute('data-law'); break; }
  if (!name) return;
  if (!own || mine(name)) {
    // The replay kept this page against ?law=: drop the parameter, so that the page and its
    // links read the page's own law.
    if (explicit && !mine(explicit)) {
      params.delete('law');
      var query = params.toString();
      history.replaceState(history.state, '', location.pathname + (query ? '?' + query : '') + location.hash);
    }
    return;
  }
  for (var i = 0; i < links.length; i++) {
    var link = links[i];
    if (name !== link.getAttribute('data-law') && name !== link.getAttribute('data-alias')) continue;
    var target = new URL(link.href);
    params.delete('law');
    target.search = params.toString();
    target.hash = location.hash;
    document.documentElement.style.visibility = 'hidden';
    location.replace(target.href);
    return;
  }
  var root = document.documentElement;
  root.setAttribute('data-law-pending', '');
  setTimeout(function () { root.removeAttribute('data-law-pending'); }, 3000);
})();
