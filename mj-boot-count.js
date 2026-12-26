/* ===== العدّاد بيقول الحق، مش بيقف على ٨٣٪ =====
   The boot counter in index.html attaches a `load` listener to every script tag when it runs, then counts them
   off. Two of those tags had already finished loading before that listener existed (the blocking mj-perf.js
   above it, and the async mj-cast-pre.js), so their load event had already fired, `done` could never reach
   `total`, and the bar sat at 11 of 13 — 83% — on every boot, forever. Nothing was stuck; the counter started at
   zero for work that was already done.
   This reads what actually happened instead: a script whose resource-timing entry exists has been fetched. No
   timers and no guessing, and when everything has been fetched it says so rather than holding at a number that
   means nothing. Loaded after the inline counter, it replaces only the reporting function; the inline block keeps
   its own retry and error behaviour untouched. */
(function(){
  function tags(){ try { return [].slice.call(document.querySelectorAll('script[src]')); } catch(e){ return []; } }
  function fetched(){
    var seen = {};
    try { performance.getEntriesByType('resource').forEach(function(r){ seen[r.name] = 1; }); } catch(e){}
    var n = 0;
    tags().forEach(function(s){
      var u = '';
      try { u = s.src || ''; } catch(e){}
      if (u && (seen[u] || seen[u.split('?')[0]])) n++;
    });
    return n;
  }
  window.__bootProgress = function(){
    var t = tags().length, d = fetched();
    var pct = t ? 0.05 + 0.35 * Math.min(1, d / t) : 0.40;
    if (t && d >= t) pct = 0.40;
    try {
      if (window.__renderer) pct = 0.65;
      if ((window.__sceneTicks || 0) > 0) pct = 0.85;
      if (window.__sceneReady) pct = 1;
    } catch(e){}
    return { done: d, total: t, failed: '', pct: pct };
  };
})();
