/* ===== مسبار القياس — ملف بيتنشر مع صفحة معاينة بس =====
   Reads the boot's own timestamps from inside the page, because an outside probe cannot: the main thread is
   inside one blocking script execution for the whole window, so an evaluate call from outside only runs after
   the boot has finished. Records FCP/DCL/load and the first moment each real milestone exists, plus what the
   cover's bar and line were doing every 100ms. Nothing here is used by the app. */
(function(){
  var P = { fcp: null, dcl: null, load: null, v5: null, shell: null, scene: null, coverGone: null, cover: [] };
  window.__PROBE = P;
  try {
    new PerformanceObserver(function(l){ l.getEntries().forEach(function(e){ if (e.name === 'first-contentful-paint' && P.fcp == null) P.fcp = Math.round(e.startTime); }); }).observe({ type: 'paint', buffered: true });
  } catch(e){}
  document.addEventListener('DOMContentLoaded', function(){ if (P.dcl == null) P.dcl = Math.round(performance.now()); });
  window.addEventListener('load', function(){ if (P.load == null) P.load = Math.round(performance.now()); });
  var t0 = performance.now();
  var iv = setInterval(function(){
    var n = Math.round(performance.now());
    try {
      if (P.v5 == null && window.__V5) P.v5 = n;
      if (P.shell == null && document.body && document.body.getAttribute('data-boot') === 'ready') P.shell = n;
      if (P.scene == null && window.__sceneReady) P.scene = n;
      var cv = document.getElementById('mj-boot-cover'), b = document.getElementById('mj-boot-bar'), w = document.getElementById('mj-boot-word');
      if (P.coverGone == null && !cv) P.coverGone = n;
      if (P.cover.length < 400) P.cover.push([n, cv ? 1 : 0, b ? b.style.width : '', w ? w.textContent : '']);
    } catch(e){}
    if (performance.now() - t0 > 40000) clearInterval(iv);
  }, 100);
})();
