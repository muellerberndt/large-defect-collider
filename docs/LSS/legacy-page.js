// Preserve experiment settings and journal anchors on old page URLs.
const previous = new URL(location.href);
const target = new URL(document.getElementById('legacy-page-link').href);
target.search = previous.search;
target.hash = previous.hash;
const assetOverride = previous.searchParams.get('dataBase');
if (assetOverride && !/^[a-z][a-z0-9+.-]*:/i.test(assetOverride)) {
  target.searchParams.set('dataBase', new URL(assetOverride, previous).href);
}
location.replace(target.href);
