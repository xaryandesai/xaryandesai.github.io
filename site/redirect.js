// Keep shared section anchors and query parameters when an old address is used.
(() => {
  const canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) return;
  const destination = new URL(canonical.href);
  destination.search = location.search;
  destination.hash = location.hash;
  location.replace(destination.pathname + destination.search + destination.hash);
})();
