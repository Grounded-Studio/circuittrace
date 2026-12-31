/* Loaded in <head>, after the hreflang links. Dutch browser (or Nederlands chosen) on an English page: go to its
   Dutch version before anything is painted. A click on a language is remembered, so a chosen language always wins. */
(function () {
  var KEY = 'ct-lang', saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.lang-switch');
    if (a) try { localStorage.setItem(KEY, a.hreflang); } catch (x) {}
  });
  if (!/^en/i.test(document.documentElement.lang)) return;
  if (saved ? saved !== 'nl' : !/^nl\b/i.test(navigator.language || '')) return;
  var alt = document.querySelector('link[rel="alternate"][hreflang="nl"]');
  if (alt) location.replace(new URL(alt.href).pathname + location.search + location.hash);
})();
