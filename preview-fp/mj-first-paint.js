/* ===== أول فريم قبل ما الـ٣.٦ ميجا تشتغل · LET THE SPLASH PAINT BEFORE THE APP PARSES =====
   Measured live on 25 Dec at 390x844: the HTML and the stylesheet were ready at ~3.0s on a cold load (~0.4s warm),
   every script was already in hand by 3.04s (cache, 0ms fetch), and the first paint landed at 9.0s cold / 4.6s
   warm — because the main thread never yielded while 3.6MB of deferred JS parsed and ran. Nothing visual is slow:
   the paint is queued behind the parse.
   So the heavy tags are left in index.html exactly as they are, with their `src` and their `?v=` (the service
   worker still precaches them, and the version label still reads its own tag), but with a type the browser will not
   run. This file puts them back, in document order, one after another, once the first frame has been committed.
   The office still arrives at the same total time. What changes is that the wait is a branded loading screen
   instead of a white one.
   If this file never loads the page cannot boot — so it does nothing clever: no fetch, no parsing, no conditions,
   just the tags that are already in the document. */
(function () {
  var SEL = 'script[type="text/x-mj-deferred"]';
  var started = false;
  function boot() {
    if (started) return; started = true;
    var tags;
    try { tags = [].slice.call(document.querySelectorAll(SEL)); } catch (e) { tags = []; }
    var i = 0;
    function next() {
      if (i >= tags.length) { try { window.__mjLateBoot = 'done'; } catch (e) {} return; }
      var old = tags[i++];
      var src = '';
      try { src = old.getAttribute('src') || ''; } catch (e) {}
      if (!src) { next(); return; }
      var s = document.createElement('script');
      try {
        if (old.getAttribute('data-mj-module') === '1') s.type = 'module';
        else s.async = false;                       /* classic: executes on load, chain keeps the order */
      } catch (e) {}
      s.src = src;
      s.onload = function () {
        /* the page's own boot code listens on the ORIGINAL tag (the module wave, v5-loader), so the load it is
           waiting for is re-dispatched here — otherwise those listeners never fire and nothing mounts */
        try { old.dispatchEvent(new Event('load')); } catch (e) {}
        next();
      };
      s.onerror = function () {
        try { old.dispatchEvent(new Event('error')); } catch (e) {}
        next();
      };
      try { (document.body || document.documentElement).appendChild(s); } catch (e) { next(); }
    }
    try { window.__mjLateBoot = 'start'; } catch (e) {}
    next();
  }
  function afterPaint() {
    try {
      if (window.requestAnimationFrame) requestAnimationFrame(function () { setTimeout(boot, 0); });
      else setTimeout(boot, 16);
    } catch (e) { boot(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', afterPaint);
  else afterPaint();
})();
