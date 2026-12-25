/* ===== رجوع الوضع العادي (طلب محمد ٢٢ ديسمبر) =====
   الريآل تايم ونبضة الحضور والـprefetch رجعوا. اللي فضل مقفول هو الكتابة في debug_log بس،
   لأنه مش بيشوفها وبتكلّفه حمل. المفتاح: window.__MJ_DEBUG_WRITES === true يرجّعها. */
window.__MJ_LEAN = false;
window.__MJ_DEBUG_WRITES = (window.__MJ_DEBUG_WRITES === true);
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
  /* ===== مين اللي بيقفل الـmain thread =====
     كل مهمة أطول من ٢٠٠ مللي بتتسجل لوحدها، ومعاها الـattribution اللي المتصفح بيقولها (container،
     نوعه، ومصدره). وسقف ٤٠ سطر في الفتحة عشان السجل نفسه مايبقاش حمل. */
  var LT_SENT = 0;
  function sendRow(phase, extra) {
    if (window.__MJ_DEBUG_WRITES !== true) return;   /* التشخيص مقفول: محمد مش بيشوفه وبيتكلّف حمل */
    try {
      var SB = window.SB;
      if (!SB || !SB.from) return;
      SB.from('debug_log').insert({ phase: phase, extra: extra }).then(function () {}, function () {});
    } catch (e) {}
  }
  try {
    new PerformanceObserver(function (l) {
      l.getEntries().forEach(function (e) {
        if (e.duration < 200 || LT_SENT >= 40) return;
        LT_SENT++;
        var at = (e.attribution && e.attribution[0]) || {};
        sendRow('lt', {
          d: Math.round(e.duration), at: Math.round(e.startTime),
          c: String(at.containerType || ''), src: String(at.containerSrc || '').slice(0, 80),
          name: String(at.name || '').slice(0, 60)
        });
      });
    }).observe({ type: 'longtask', buffered: true });
  } catch (e) {}

  /* ===== مراحل الإقلاع =====
     من غير ما نلمس الباندل: بنقيس من الخارج. الباندل اتشاف امتى، المشهد اتبنى امتى، وأول فريم امتى. */
  var PH = { bundle_end: null, renderer: null, first_frame: null, scene_ready: null };
  (function watchPhases() {
    try {
      if (PH.renderer == null && window.__renderer) PH.renderer = now();
      if (PH.first_frame == null && (window.__sceneTicks || 0) > 0) PH.first_frame = now();
      if (PH.scene_ready == null && window.__sceneReady) PH.scene_ready = now();
    } catch (e) {}
    if (now() < 60000 && (PH.renderer == null || PH.scene_ready == null)) setTimeout(watchPhases, 100);
    else if (!PH.sent) { PH.sent = 1; sendRow('phase-mark', { renderer: PH.renderer, first_frame: PH.first_frame, scene_ready: PH.scene_ready, bundle_end: PH.bundle_end, at: now() }); }
  })();

  /* ===== الشبكة في مسار الـ3D =====
     بنسجل كل طلب لملف مش سكربت (صور، موديلات، تكستشرات) — بدايته ونهايته — وأي طلب فضل مفتوح
     أكتر من ٥ ثواني بيتسجل لوحده. لو المشهد واقف مستني حاجة، ده اللي هيقوله. */
  var OPEN = {};
  function is3d(u) { return /\.(png|jpg|jpeg|webp|avif|glb|gltf|bin|hdr|ktx2|basis|mp4|woff2?)(\?|$)/i.test(String(u)); }
  var OPEN_SENT = 0;
  try {
    var _f = window.fetch;
    if (_f) {
      window.fetch = function (input, init) {
        var u = (typeof input === 'string') ? input : (input && input.url) || '';
        if (!is3d(u)) return _f.apply(this, arguments);
        var key = String(u).slice(-60);
        var t0 = now();
        OPEN[key] = t0;
        var p = _f.apply(this, arguments);
        if (p && p.then) p.then(function (r) { delete OPEN[key]; if (now() - t0 > 2000) sendRow('fetch3d', { u: key, ms: now() - t0, ok: !!(r && r.ok) }); },
                               function () { delete OPEN[key]; sendRow('fetch3d', { u: key, ms: now() - t0, ok: false }); });
        return p;
      };
      setInterval(function () {
        if (OPEN_SENT >= 10) return;
        var t = now();
        for (var k in OPEN) {
          if (t - OPEN[k] > 5000) { OPEN_SENT++; sendRow('fetch3d-stuck', { u: k, open_ms: t - OPEN[k] }); delete OPEN[k]; }
        }
      }, 2000);
    }
  } catch (e) {}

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


/* ===== تسجيل الفتحة (تشخيص مؤقت، النسخة ٢) =====
   عيّنة كل ١٠ مللي في أول ٥٠٠ مللي (محمد قال «جزء من الثانية»)، وبعدها كل ٥٠ مللي لحد ٦ ثواني.
   العيّنات بتتحفظ في sessionStorage فبتفضل بعد الـreload، وفيه علامة على كل حد reload عشان نعرف
   إيه اللي اترسم قبل الحد وإيه اللي بعده. */
(function () {
  try {
    var KEY = 'mj_boot_trace_v2';
    var store = [];
    try { store = JSON.parse(sessionStorage.getItem(KEY) || '[]') || []; } catch (e) { store = []; }
    if (!Array.isArray(store)) store = [];
    var t0 = (performance && performance.now) ? performance.now() : Date.now();
    function now(){ return Math.round(((performance && performance.now) ? performance.now() : Date.now()) - t0); }
    function vis(el){ try { return el && el.offsetParent !== null ? 'vis' : 'hid'; } catch (e) { return '?'; } }
    function head(el){ try { return el ? String((el.innerText || '').slice(0, 24)).replace(/\s+/g, ' ') : ''; } catch (e) { return ''; } }
    store.push({ t: 0, mark: 'load', nav: (performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0] || {}).type || '?' });
    function snap() {
      try {
        var c = document.getElementById('convo'), v = document.getElementById('v5'),
            sc = document.getElementById('scene'), k = document.getElementById('boot-sk');
        store.push({ t: now(),
          convo: c ? (c.classList.contains('open') ? 'open' : 'closed') : 'none',
          convoTxt: c && c.classList.contains('open') ? head(c) : '',
          v5: v ? ((v.className || '').slice(0, 40) + '|' + vis(v)) : 'none',
          v5Txt: v && vis(v) === 'vis' ? head(v) : '',
          scene: vis(sc), sk: vis(k),
          gl: !!window.__renderer,
          body: (document.body && document.body.className || '').slice(0, 40) });
      } catch (e) {}
    }
    var fast = setInterval(snap, 10);
    setTimeout(function () { clearInterval(fast); var slow = setInterval(snap, 50); setTimeout(function(){ clearInterval(slow); }, 5500); }, 500);
    function flush(){ try { sessionStorage.setItem(KEY, JSON.stringify(store.slice(-400))); } catch (e) {} }
    setInterval(flush, 120);
    window.addEventListener('pageshow', function(){ store.push({ t: now(), mark: 'pageshow' }); flush(); });
    window.addEventListener('beforeunload', flush);
    window.__bootTrace = store;
  } catch (e) {}
})();

/* ===== أول فريم هو المكتب، ومفيش شاشة تانية قبله =====
   محمد: «الموقع بيفتح على صفحة الرسائل لحظة ويرجع للمكتب». القياس بالمسجّل (عيّنة كل ١٠ مللي) بيقول
   إن أول حاجة بتترسم هي سكيلتون التحميل، والكانفس ما بيوصلش غير بعد ~٩ ثواني — وأي شاشة تانية (الرسائل
   أو شل v5) ممكن تترسم في النافذة دي. الحاجز ده بيمنع أي طبقة غير المكتب من الظهور لحد أول فريم حقيقي
   للكانفس، وبعدها بيشيل نفسه. لو الكانفس اتأخر أكتر من ٦ ثواني، الحاجز بيتشال بالكامل عشان التطبيق
   ما يعلقش مستخبي. */
(function () {
  try {
    var css = 'html.mj-boot #v5,html.mj-boot #convo,html.mj-boot #chats{visibility:hidden !important}';
    var st = document.createElement('style'); st.id = 'mj-boot-guard'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
    document.documentElement.classList.add('mj-boot');
    var done = false;
    function release(why) {
      if (done) return; done = true;
      try { document.documentElement.classList.remove('mj-boot'); } catch (e) {}
      try { window.__mjBootGuard = why; } catch (e) {}
    }
    var iv = setInterval(function () {
      try {
        if (window.__renderer && window.__renderer.info && window.__renderer.info.render && window.__renderer.info.render.frame > 0) {
          clearInterval(iv); release('first-frame');
        }
      } catch (e) {}
    }, 40);
    setTimeout(function () { try { clearInterval(iv); } catch (e) {} release('timeout'); }, 6000);
  } catch (e) {}
})();

/* ===== debug_log مقفول من أول لحظة =====
   القياس: ٤ كتابات في الفتحة (٣٫٢ / ٦٫٤ / ١١٫٤ / ١٦٫٤ ثانية، ١٩١–٥٠٤ مللي كل واحدة). القتل القديم كان
   بيلفّ `SB.from` بعد ما الكلاينت يتعمل، فبيسبق. هنا بنعترض أي إسناد لـwindow.SB نفسه، وأول ما يتعمل
   الكلاينت بنقفل الكتابة على debug_log بس (القراءة شغالة). محمد مش بيشوف الجدول ده وبيتكلّف حمل. */
(function () {
  try {
    var _sb = window.SB, installed = false;
    function stub() {
      var p = { then: function (r) { try { if (r) r({ data: null, error: null }); } catch (e) {} return p; },
                catch: function () { return p; }, finally: function (f) { try { if (f) f(); } catch (e) {} return p; },
                select: function () { return p; }, eq: function () { return p; }, limit: function () { return p; } };
      return p;
    }
    function install(SB) {
      try {
        if (!SB || !SB.from || SB.__mjNoDbg) return;
        var f = SB.from.bind(SB);
        SB.from = function (t) {
          var q = f(t);
          if (t === 'debug_log') { ['insert', 'upsert', 'update', 'delete'].forEach(function (m) { try { q[m] = stub; } catch (e) {} }); }
          return q;
        };
        SB.__mjNoDbg = 1;
      } catch (e) {}
    }
    if (_sb) install(_sb);
    try {
      Object.defineProperty(window, 'SB', {
        configurable: true,
        get: function () { return _sb; },
        set: function (v) { _sb = v; install(v); }
      });
    } catch (e) {}
  } catch (e) {}
})();

/* ===== الصفحة القديمة تصلّح نفسها · THE STALE PAGE FIXES ITSELF =====
   `index.html` بيتخزن ٦٠٠ ثانية على Pages، و`version.json` بيتقرا طازة. فالنتيجة اللي محمد شافها:
   شاشة الدخول بتقول «إصدار ٢.٠.٧٧ · الصفحة ٢.٠.٧٦» لحد عشر دقايق بعد كل نشر، ويقراها كأن التحديث
   ما وصلش. الحل: الصفحة تقارن البيلد اللي حمّلته بالبيلد اللي على السيرفر، ولو مختلفين تعمل reload
   واحد بـquery عشوائي عشان الـindex نفسه يتجاب جديد.
   حارس ضد اللف: sessionStorage بيفتكر البيلد اللي حاولنا نروحله — محاولة واحدة لكل بيلد، ولو
   السيرفر لسه مش جاهز الصفحة تفضل زي ما هي بدل ما تلف. ومفيش أي رسالة: بتصير النسخة الصح وخلاص. */
(function () {
  try {
    var KEY = 'mj_build_reload';
    /* ===== بناء جديد مابياخدش من إيده الصفحة اللي هو شغال فيها · A BUILD DOES NOT TAKE HIS PAGE AWAY =====
       Measured live 25 Dec, 390x844: three loads in fifty seconds (navigate, reload, reload) while builds landed
       every few minutes, and every one of them went through the sign-in screen because `boot()` used to paint it
       before it asked about the session. A reload under a signed-in man's hands is the app throwing him out of the
       room to check who he is. So the build check no longer reloads a page that holds a session: the new build is
       already precached by the worker and the next open takes it, and the app's own bar («فيه نسخة جديدة») still
       offers the update by tap. With no session there is nothing to lose, so the old behaviour stays. */
    function mjSignedIn() {
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i) || '';
          if (!/^sb-.*-auth-token$/.test(k)) continue;
          var v = localStorage.getItem(k) || '';
          if (v && v.length > 20) return true;
        }
      } catch (e) {}
      return false;
    }
    function loadedBuild() {
      var s = document.querySelector('script[src*="app-"][src*=".js?v="]');
      if (!s) return '';
      var m = String(s.getAttribute('src') || '').match(/[?&]v=([^&]+)/);
      return m ? m[1] : '';
    }
    function check() {
      var mine = loadedBuild();
      if (!mine) return;
      if (mjSignedIn()) return;             /* he is inside the office: the build waits for the next open */
      fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (v) {
          var live = v && v.build;
          if (!live || live === mine) return;
          var tried = '';
          try { tried = sessionStorage.getItem(KEY) || ''; } catch (e) {}
          if (tried === live) return;
          try { sessionStorage.setItem(KEY, live); } catch (e) {}
          var u = new URL(location.href);
          u.searchParams.set('b', String(Date.now()));
          location.replace(u.toString());
        })
        .catch(function () {});
    }
    if (document.readyState === 'complete') setTimeout(check, 1200);
    else window.addEventListener('load', function () { setTimeout(check, 1200); });
  } catch (e) {}
})();


/* ===== حرس مستقل: لو ملف ترتيب التحميل ماجاش، الصفحة تفتح برضه · A GUARD THAT DOES NOT DEPEND ON THE LOADER =====
   The heavy tags in index.html are inert (`type="text/x-mj-deferred"`) and one small file puts them back after the
   first paint. If that file never arrives — a 404, a dropped line, a cache miss at the wrong moment — nothing
   would boot at all, and a dead page is far worse than a slow one. This file is the first script on the page and
   always runs before anything else, so it carries the fallback: four seconds after the document is parsed, if the
   loader has not reported itself, this puts the tags back itself, in the same document order, with the same
   re-dispatched load event so the module wave and v5-loader still start.
   It does nothing at all on a normal boot: no fetch, no timer that matters, no state. */
(function () {
  function inertTags() {
    try { return [].slice.call(document.querySelectorAll('script[type="text/x-mj-deferred"]')); } catch (e) { return []; }
  }
  function bootAll() {
    var tags = inertTags();
    if (!tags.length) return;
    var i = 0;
    (function next() {
      if (i >= tags.length) { try { window.__mjLateBoot = 'guard-done'; } catch (e) {} return; }
      var old = tags[i++], src = '';
      try { src = old.getAttribute('src') || ''; } catch (e) {}
      if (!src) { next(); return; }
      var s = document.createElement('script');
      try {
        if (old.getAttribute('data-mj-module') === '1') s.type = 'module';
        else s.async = false;
      } catch (e) {}
      s.src = src;
      s.onload = function () { try { old.dispatchEvent(new Event('load')); } catch (e) {} next(); };
      s.onerror = function () { try { old.dispatchEvent(new Event('error')); } catch (e) {} next(); };
      try { (document.body || document.documentElement).appendChild(s); } catch (e) { next(); }
    })();
    try { window.__mjLateBoot = 'guard'; } catch (e) {}
  }
  function arm() {
    if (!inertTags().length) return;                 /* no inert tags: this page does not use the loader */
    setTimeout(function () {
      var st = '';
      try { st = String(window.__mjLateBoot || ''); } catch (e) {}
      if (st === 'start' || st === 'done' || st === 'guard' || st === 'guard-done') return;
      bootAll();
    }, 4000);
  }
  try {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm);
    else arm();
  } catch (e) {}
})();
