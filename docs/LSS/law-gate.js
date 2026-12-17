// The law gate. A classic script in the head of every page, so it runs before the body is
// parsed and nothing of the page paints first. The site shows one law; the pages of earlier
// experiments are an archive with its own addresses. An archived page names its counterparts
// in <link rel="alternate" data-law>. A published link with ?law=NAME to such a page goes to
// that counterpart with every other parameter and the hash, so /catalogue.html?law=v4&id=1
// opens /v4/catalogue.html?id=1. On an archived player the parameter of a replay names its
// player, with or without ?law=. An unknown name keeps an archived page hidden until
// law-context.js shows its notice. A page of the current law names no counterpart: it drops
// ?law= and shows its own records. The entry page at the root address routes by itself.
// On a narrow screen, where the masthead nav scrolls, the gate also brings the current
// section into view.
(function () {
  var params = new URLSearchParams(location.search);
  var explicit = params.get('law');
  var name = explicit;
  var own = document.querySelector('meta[name="ldc-law"]');
  var links = document.querySelectorAll('link[rel="alternate"][data-law]');
  var mine = function (law) { return own && (law === own.content || law === own.getAttribute('data-alias')); };
  // Drop ?law= from the address, so that the page and its links read the page's own law.
  var drop = function () {
    params.delete('law');
    var query = params.toString();
    history.replaceState(history.state, '', location.pathname + (query ? '?' + query : '') + location.hash);
  };
  document.addEventListener('DOMContentLoaded', function () {
    var current = document.querySelector('header.mast nav [aria-current]');
    var nav = current && current.parentNode;
    if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = current.offsetLeft - nav.offsetLeft - 16;
  });
  if (!links.length) {
    if (explicit) drop();
    return;
  }
  // On an archived player, a replay names its player: ?experiment= and ?setup= one of them,
  // ?home= and ?replay= the other.
  var names = function (node) { return (node.getAttribute('data-replays') || '').split(' ').filter(Boolean); };
  var named = function (node) { return names(node).some(function (key) { return params.has(key); }); };
  if (own && named(own)) name = own.content;
  else for (var j = 0; j < links.length; j++) if (named(links[j])) { name = links[j].getAttribute('data-law'); break; }
  if (!name) return;
  if (!own || mine(name)) {
    // The replay kept this page against ?law=.
    if (explicit && !mine(explicit)) drop();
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
