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
  document.addEventListener('DOMContentLoaded', function () {
    var current = document.querySelector('header.mast nav [aria-current]');
    var nav = current && current.parentNode;
    if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = current.offsetLeft - nav.offsetLeft - 16;
  });
  var params = new URLSearchParams(location.search);
  var name = params.get('law');
  var own = document.querySelector('meta[name="ldc-law"]');
  var links = document.querySelectorAll('link[rel="alternate"][data-law]');
  // On a player, a replay names its law: ?experiment= and ?setup= open v3 replays, ?home=
  // a v4 replay. The link goes to the player of the law that recorded the replay.
  var names = function (node) { return (node.getAttribute('data-replays') || '').split(' ').filter(Boolean); };
  var named = function (node) { return names(node).some(function (key) { return params.has(key); }); };
  if (own && named(own)) name = own.content;
  else for (var j = 0; j < links.length; j++) if (named(links[j])) { name = links[j].getAttribute('data-law'); break; }
  if (!name) return;
  if (!own || name === own.content || name === own.getAttribute('data-alias')) return;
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
