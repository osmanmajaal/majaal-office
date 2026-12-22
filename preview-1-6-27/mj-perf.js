/* ===== عدّاد سرعة الفتح =====
   «التطبيق بيفتح بطيء» — الكلام ده لازم يتحول لأرقام: قد إيه للباندل، قد إيه لسوبابيز،
   قد إيه لبناء المشهد. الملف ده مش بيلمس شكل ولا سلوك: بيقرا توقيتات المتصفح
   وبيسجل سطر واحد في debug_log أول ما المكتب يجهز. */
(function () {
  if (window.__mjPerfOn) return;
  window.__mjPerfOn = 1;
  var M = { fcp: null, lcp: null, dcl: null, load: null, scene: null, cover: null, cover_why: null };
  function now() { try { return Math.round(performance.now()); } catch (e) { return 0; } }
  function kb(n) { return Math.round((n || 0) / 1024); }

  try {
    new PerformanceObserver(function (l) {
      l.getEntries().forEach(function (e) {
        if (e.name === 'first-contentful-paint' && M.fcp == null) M.fcp = Math.round(e.startTime);
      });
    }).observe({ type: 'paint', buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver(function (l) {
      var es = l.getEntries();
      if (es.length) M.lcp = Math.round(es[es.length - 1].startTime);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (e) {}
  /* المهام الطويلة: دي اللي بتحسها «التطبيق علّق». كل مهمة أطول من ٥٠ مللي بتتحسب. */
  var LT = { n: 0, total: 0, max: 0, first: null };
  try {
    new PerformanceObserver(function (l) {
      l.getEntries().forEach(function (e) {
        LT.n++; LT.total += Math.round(e.duration);
        if (e.duration > LT.max) LT.max = Math.round(e.duration);
        if (LT.first == null) LT.first = Math.round(e.startTime);
      });
    }).observe({ type: 'longtask', buffered: true });
  } catch (e) {}
  /* الشل: امتى v5 قالت ready، وامتى الناف بار بان — قبل المشهد ولا بعده */
  var S = { shell: null, nav: null };
  (function watchShell() {
    try {
      if (S.shell == null && document.body && document.body.getAttribute('data-boot') === 'ready') S.shell = now();
      if (S.nav == null && document.getElementById('bottomnav')) S.nav = now();
    } catch (e) {}
    if (now() < 30000 && (S.shell == null || S.nav == null)) setTimeout(watchShell, 100);
  })();
  document.addEventListener('DOMContentLoaded', function () { if (M.dcl == null) M.dcl = now(); });
  window.addEventListener('load', function () { if (M.load == null) M.load = now(); });

  /* الموارد: الباندل التقيل لوحده، وإجمالي الجافاسكريبت، وطلبات سوبابيز */
  function res() {
    var o = { js: [], js_kb: 0, sb_n: 0, sb_first: null, sb_last: null };
    try {
      (performance.getEntriesByType('resource') || []).forEach(function (e) {
        var n = String(e.name).split('/').pop().split('?')[0];
        var k = kb(e.transferSize || e.encodedBodySize || 0);
        if (/\.js$/.test(n)) {
          o.js_kb += k;
          o.js.push({ n: n, s: Math.round(e.startTime), d: Math.round(e.duration), kb: k });
        }
        if (/supabase\.co/.test(e.name)) {
          o.sb_n++;
          if (o.sb_first == null) o.sb_first = Math.round(e.startTime);
          o.sb_last = Math.max(o.sb_last || 0, Math.round(e.responseEnd || (e.startTime + e.duration)));
        }
      });
      o.js.sort(function (a, b) { return b.d - a.d; });
      o.js = o.js.slice(0, 6);
    } catch (e) {}
    return o;
  }
  function payload(why) {
    var r = res();
    return {
      v: (window.__mjServedVersion || ''), at: why,
      fcp: M.fcp, lcp: M.lcp, dcl: M.dcl, load: M.load,
      scene_ms: M.scene, cover_ms: M.cover, cover_why: M.cover_why,
      js: r.js, js_kb: r.js_kb,
      sb_n: r.sb_n, sb_first: r.sb_first, sb_last: r.sb_last,
      shell_ms: S.shell, nav_ms: S.nav,
      lt_n: LT.n, lt_total: LT.total, lt_max: LT.max, lt_first: LT.first,
      dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
      mem: (navigator.deviceMemory || null), cores: navigator.hardwareConcurrency || null,
      conn: (navigator.connection && navigator.connection.effectiveType) || null
    };
  }
  var sent = false;
  function send(why) {
    if (sent) return;
    var SB = null;
    try { SB = window.SB; } catch (e) {}
    if (!SB || !SB.from) return;
    sent = true;
    var p = payload(why);
    try { localStorage.setItem('mj_perf_last', JSON.stringify(p)); } catch (e) {}
    try { SB.from('debug_log').insert({ phase: 'boot-perf', extra: p }).then(function () {}, function () {}); } catch (e) {}
  }
  window.__mjPerfReport = function () { return payload('manual'); };

  (function watch() {
    try {
      if (M.scene == null && window.__sceneReady) M.scene = now();
      if (M.cover == null && window.__mjBootHidden) { M.cover = now(); M.cover_why = String(window.__mjBootHidden); }
    } catch (e) {}
    if (M.scene != null && M.cover != null) return send('scene');
    if (now() > 20000) return send('timeout');
    setTimeout(watch, 100);
  })();
  setTimeout(function () { send('late'); }, 25000);
})();
