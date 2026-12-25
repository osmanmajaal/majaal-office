/* ===== الوضع الخفيف: قتل الكتابات الدورية من غير ما نلمس الباندل =====
   نبضة الحضور بتكتب في `person_presence` كل فترة، والتشخيص بيكتب في `debug_log` مع كل حدث. الاتنين
   مش شغل التطبيق، وهما اللي بيسخّنوا الداتابيز على نانوالخطة المجانية.
   بدل ما نعدّل جوه `app-906789ee.js` (ويرجع مع أول دروب من المهندس)، بنلفّ `SB.from` نفسه: أي كتابة
   على الجدولين دول بترجع كائن فاضي من غير أي طلب شبكة. القراءة منهم شغالة زي ما هي.
   المفتاح: window.__MJ_LEAN = false يرجّع كل حاجة زي الأصل. */
(function () {
  /* الحضور رجع (طلب محمد). التشخيص لسه مقفول: debug_log بس. */
  var KILL = (window.__MJ_LEAN === false) ? ['debug_log'] : ['person_presence', 'debug_log'];
  var MUT = ['insert', 'upsert', 'update', 'delete'];
  function stub() {
    var o = { data: null, error: null, count: null, status: 200, statusText: 'OK' };
    var p = { then: function (res) { try { if (res) res(o); } catch (e) {} return p; },
              catch: function () { return p; },
              finally: function (f) { try { if (f) f(); } catch (e) {} return p; },
              select: function () { return p; }, eq: function () { return p; }, limit: function () { return p; } };
    return p;
  }
  function wrap() {
    try {
      var SB = window.SB;
      if (!SB || !SB.from || SB.__mjLeanFrom) return !!SB;
      var origFrom = SB.from.bind(SB);
      SB.from = function (t) {
        var q = origFrom(t);
        if (KILL.indexOf(t) !== -1) {
          for (var i = 0; i < MUT.length; i++) {
            try { q[MUT[i]] = stub; } catch (e) {}
          }
        }
        return q;
      };
      SB.__mjLeanFrom = 1;
      try { window.__mjLeanKilled = { killed: KILL.slice(), at: Date.now() }; } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  var tries = 0;
  (function again() {
    tries++;
    if (wrap() || tries > 40) return;
    setTimeout(again, 250);
  })();
})();

/* ===== الرجوع من الخلفية =====
   محمد: «لو سبت الموبايل شوية ورجعت، التطبيق بيظلم ومش بيرجع يحمل تاني».
   الملف ده مش بيغيّر شكل حاجة: بيراقب الحالة اللي الموبايل بيرجع بيها، وبيسجلها،
   ولو الصفحة بقت ساكتة وهو شايفها بيحاول يصلّح مرة، وبعدها يعيد التحميل بنفسه. */
(function () {
  var HID_AT = 0, STALL = 0, LAST = Date.now(), VIS = !document.hidden;
  /* does this browser hold a session? the token supabase-js keeps in localStorage is the honest answer */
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
  function log(phase, extra) {
    try {
      var SB = window.SB;
      if (!SB || !SB.from) return;
      SB.from('debug_log').insert({ phase: phase, extra: extra }).then(function () {}, function () {});
    } catch (e) {}
  }
  function ctxState() {
    try {
      var c = document.getElementById('scene');
      var gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
      return gl ? (gl.isContextLost() ? 'lost' : 'ok') : 'none';
    } catch (e) { return 'err'; }
  }
  function sess() {
    try {
      var raw = localStorage.getItem(Object.keys(localStorage).filter(function (k) { return /auth-token/.test(k); })[0] || '');
      return raw ? 'has' : 'none';
    } catch (e) { return '?'; }
  }
  /* أسماء مفاتيح التخزين ووقت انتهاء الجلسة — أسماء وتواريخ بس، مفيش أي قيمة سرية */
  function authInfo() {
    var out = { keys: [], exp: null, age_s: null };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || '';
        if (!/auth|sb-|supabase/i.test(k)) continue;
        out.keys.push(k);
        if (/auth-token/.test(k)) {
          try {
            var v = JSON.parse(localStorage.getItem(k) || '{}');
            var exp = v && (v.expires_at || (v.currentSession && v.currentSession.expires_at));
            if (exp) { out.exp = Number(exp); out.age_s = Math.round(Date.now() / 1000 - Number(exp)); }
          } catch (e) {}
        }
      }
    } catch (e) {}
    return out;
  }
  /* أرقام المشهد: كام فريم عدى، وكام draw call وكام مثلث — عشان نعرف التقيل بكام مش إنه تقيل وبس */
  function glStats() {
    var o = { fps15: null, since_frame_ms: null, calls: null, tris: null, pr: null, shadows: null };
    try {
      var now = Date.now();
      o.since_frame_ms = now - LAST;
      o.fps15 = Math.round(((window.__mjResumeFrames || 0) - (window.__mjResumeFramesAt15 || 0)));
    } catch (e) {}
    try {
      var r = window.__renderer;
      if (r) {
        o.pr = (r.getPixelRatio ? Math.round(r.getPixelRatio() * 100) / 100 : null);
        o.shadows = !!(r.shadowMap && r.shadowMap.enabled);
        if (r.info && r.info.render) { o.calls = r.info.render.calls; o.tris = r.info.render.triangles; }
      }
    } catch (e) {}
    try { window.__mjResumeFramesAt15 = window.__mjResumeFrames || 0; } catch (e) {}
    return o;
  }
  /* ===== سويتش طوارئ من غير نشرة =====
     mj_lowfx=1 في التخزين أو ?lowfx=1 في العنوان: يقفل الظل ويخلي كثافة البكسل ١.
     الافتراضي مش متغير — ده مخرج لو الجهاز اتخنق. */
  function applyLowFx() {
    var on = false;
    try { on = localStorage.getItem('mj_lowfx') === '1' || /[?&]lowfx=1/.test(location.search); } catch (e) {}
    if (!on) return;
    try {
      var r = window.__renderer;
      if (r) {
        if (r.shadowMap) r.shadowMap.enabled = false;
        if (r.setPixelRatio) r.setPixelRatio(1);
        if (window.__scene && window.__scene.traverse) window.__scene.traverse(function (o) { if (o.isLight) o.castShadow = false; });
        log('lowfx-on', snap('lowfx'));
      }
    } catch (e) {}
  }
  window.__mjLowFx = applyLowFx;

  function snap(evt) {
    return {
      evt: evt, hid: HID_AT ? Math.round((Date.now() - HID_AT) / 1000) : 0,
      ctx: ctxState(), ready: !!window.__sceneReady, sess: sess(),
      canvas: (function () { var c = document.getElementById('scene'); return c ? (c.width + 'x' + c.height) : 'none'; })(),
      ver: window.__mjServedVersion || '', build: (window.__mjBuild || ''), stall: STALL,
      auth: authInfo(),
      gl: glStats()
    };
  }
  function resume(evt) {
    if (document.hidden) return;
    HID_AT = HID_AT || Date.now();
    var s = snap(evt);
    log('resume', s);
    /* ١) الـcontext ممكن يكون مات وهو في الخلفية */
    setTimeout(function () {
      var c = ctxState();
      if (c === 'lost') {
        try { if (window.__healScene) window.__healScene('resume'); } catch (e) {}
        try {
          var cv = document.getElementById('scene');
          var ev = new Event('webglcontextlost', { cancelable: true });
          ev.preventDefault = function () {};
          cv && cv.dispatchEvent(ev);
        } catch (e) {}
        log('resume-heal', snap('heal'));
      }
      /* ٢) الجلسة: جدّدها؛ لو مفيش جلسة خالص، الشاشة لازم تقول كده */
      try {
        if (window.SB && window.SB.auth) {
          window.SB.auth.getSession().then(function (r) {
            var s2 = r && r.data && r.data.session;
            if (!s2) { log('resume-nosession', snap('nosession')); return; }
            window.SB.auth.refreshSession().then(function (rr) {
              log('resume-refresh', { ok: !!(rr && rr.data && rr.data.session), err: rr && rr.error ? String(rr.error.message || rr.error) : '' });
            }, function (e) { log('resume-refresh-fail', { err: String(e && e.message || e) }); });
          }, function () {});
        }
      } catch (e) {}
      try { if (window.__kick) window.__kick(); } catch (e) {}
    }, 350);
    HID_AT = 0;
  }
  setTimeout(applyLowFx, 1500);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { HID_AT = Date.now(); VIS = false; return; }
    VIS = true; resume('visibility');
  });
  window.addEventListener('pageshow', function (e) { if (!document.hidden) resume(e && e.persisted ? 'pageshow-bf' : 'pageshow'); });
  window.addEventListener('focus', function () { if (!document.hidden) resume('focus'); });
  document.addEventListener('resume', function () { resume('resume-event'); });

  /* الحارس: شاشة ظاهرة وساكتة — مفيش رسم ولا نبض. الأول نحاول نصلّح، والتاني نعيد التحميل. */
  function beat() { LAST = Date.now(); }
  (function loop() {
    requestAnimationFrame(function () {
      beat();
      try { window.__mjResumeFrames = (window.__mjResumeFrames || 0) + 1; } catch (e) {}
      setTimeout(loop, 1000);
    });
  })();
  setInterval(function () {
    if (document.hidden) return;
    var quiet = Date.now() - LAST;
    if (quiet > 12000) {
      STALL++;
      log('stall', snap('stall'));
      if (STALL === 1) {
        try { if (window.__healScene) window.__healScene('stall'); } catch (e) {}
        try { if (window.__kick) window.__kick(); } catch (e) {}
      } else if (STALL >= 2) {
        /* ===== صفحة فيها جلسة مابتتدورش غير لما تكون ميتة فعلًا · A SIGNED-IN PAGE IS THE LAST THING RELOADED =====
           Two twelve-second silences were enough to reload the page under him, and every reload went through the
           sign-in screen. A page holding a session gets four silences and two heal attempts first, so an ordinary
           stall is repaired instead of costing him the room. With no session the old behaviour stays. */
        if (mjSignedIn() && STALL < 4) {
          try { if (window.__healScene) window.__healScene('stall-again'); } catch(e) {}
          try { if (window.__kick) window.__kick(); } catch(e) {}
        } else {
          log('stall-reload', snap('reload'));
          try { location.reload(); } catch (e) {}
        }
      }
      LAST = Date.now();
    } else if (STALL) { STALL = 0; }
  }, 5000);
})();

/* ===== البناء الجديد يوصل في نفس الفتحة =====
   محمد كان بيفتح التطبيق ويشوف بناء قديم لأن الوركر الجديد بيستنى. دلوقتي: عند الفتح بنسأل version.json
   (مش من الكاش)، ولو البناء اللي شغال مختلف عن اللي على السيرفر بنطلب من الوركر الجديد ياخد التحكم،
   وأول `controllerchange` بنعمل reload واحد بس — محروس بمفتاح في sessionStorage، فمفيش إعادة تحميل تانية. */
(function () {
  try {
    var KEY = 'mj_build_applied';
    /* ===== بناء جديد مابياخدش من إيده الصفحة اللي هو شغال فيها · A BUILD DOES NOT TAKE HIS PAGE AWAY =====
       The worker taking over fired `controllerchange`, and this block reloaded the page on it, plus a second reload
       on a 2.5s timer when the build still differed. With a publish every few minutes today that is a reload under
       a signed-in man's hands every few minutes, and every one of them used to land on the sign-in screen (measured
       live 25 Dec at 390x844: three loads in fifty seconds). The new worker still takes over and still precaches
       the new build; the page just is not thrown away for it. The next open takes the new build, and the app's own
       bar («فيه نسخة جديدة — اضغط للتحديث») still offers it by tap. */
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
    function mjReload(why) {
      if (mjSignedIn()) { try { window.__mjUpdDeferred = String(why || ''); } catch (e) {} return false; }
      try { location.reload(); } catch (e) {}
      return true;
    }
    function running() {
      try {
        var c = navigator.serviceWorker && navigator.serviceWorker.controller;
        if (!c || !c.scriptURL) return '';
        return new URL(c.scriptURL).searchParams.get('v') || '';
      } catch (e) { return ''; }
    }
    try {
      if (navigator.serviceWorker) {
        navigator.serviceWorker.addEventListener('controllerchange', function () {
          try {
            var want = window.__mjWantBuild || '';
            if (want && sessionStorage.getItem(KEY) === want) return;
            if (want) sessionStorage.setItem(KEY, want);
          } catch (e) {}
          try { mjReload('controllerchange'); } catch (e) {}
        });
      }
    } catch (e) {}
    if (!window.fetch) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
      if (!v || !v.build) return;
      window.__mjWantBuild = String(v.build);
      var cur = running();
      if (!cur || cur === v.build) return;
      try { if (sessionStorage.getItem(KEY) === v.build) return; } catch (e) {}
      try {
        navigator.serviceWorker.getRegistration().then(function (reg) {
          if (!reg) { try { sessionStorage.setItem(KEY, v.build); } catch (e) {} mjReload('no-reg'); return; }
          try { reg.update(); } catch (e) {}
          if (reg.waiting) { try { reg.waiting.postMessage({ type: 'mj-skip-waiting' }); } catch (e) {} }
          if (reg.installing) {
            reg.installing.addEventListener('statechange', function () {
              if (reg.waiting) { try { reg.waiting.postMessage({ type: 'mj-skip-waiting' }); } catch (e) {} }
            });
          }
          setTimeout(function () {
            try { if (running() === v.build) return; } catch (e) {}
            try { if (sessionStorage.getItem(KEY) === v.build) return; sessionStorage.setItem(KEY, v.build); } catch (e) {}
            mjReload('build-timeout');
          }, 2500);
        });
      } catch (e) {}
    }).catch(function () {});
  } catch (e) {}
})();
