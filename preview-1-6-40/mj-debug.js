/* ============================================================================
   mj-debug.js — THE APP REPORTS ITS OWN FAILURES TO THE DATABASE
   ----------------------------------------------------------------------------
   Why this file exists: for a whole night we have been guessing. Every symptom
   on Mohamed's phone (the page jumping, back not returning to where he came
   from, groups showing nothing, أنس's threads missing, presence dark) was
   argued from code that runs in a harness that is not his phone. He is not a
   developer and I cannot open his browser, so the app has to say what happened.

   WHAT IT WRITES: one row per fact into public.debug_log — the build string,
   the route at boot, the route saved for the reload, every navigation with
   from/to, every back press and what it did, the outcome of the restore
   attempts, the results of the group / agents / presence reads with their
   error codes, every failed request (status or network error), and every
   uncaught error. The columns are the ones the table has; anything that does
   not fit a column goes into `extra` as jsonb.

   THE THREE RULES IT IS BUILT ON:
   1. It must never slow the app down. Listeners are passive, nothing runs on
      the scroll path except a few arithmetic ops, and the write is batched and
      sent on a timer, never inside a touch or a scroll handler.
   2. It must never throw. Every hook is wrapped on its own, and a failure in
      one hook cannot stop the others.
   3. A failed write is not a lost fact. The batch is kept, retried once after
      two seconds, and then backed off to every fifteen seconds — still kept.
      It is loud in the console and visible in window.__mjDbg.health().
   ============================================================================ */
(function () {
  'use strict';
  if (window.__mjDbg && window.__mjDbg.__ready) return;

  var BUILD = 'mj-20261222-1830-v1.7.40';   /* rewritten by the build script */
  var TABLE = 'debug_log';
  var dayCapped = 0;
  var MAX_QUEUE = 120;        /* rows kept in memory; the oldest go first */
  var BATCH = 30;             /* rows per write — fewer requests, same facts */
  var FLUSH_EVERY = 15000;    /* ms between writes: 275 rows in 12 minutes was too loud for a free-tier project */
  /* ===== SIX HUNDRED ROWS IS TEN MINUTES OF A BUSY SESSION =====
     His phone was open from 00:28 and hit the cap before 08:10, and from then on it wrote nothing at all — while
     `person_presence` kept updating, because that is a different path with no cap. A live phone that looks dead is
     the worst possible instrument: this morning two diagnoses were built on the wrong session because of it. A
     diagnostic row is a few hundred bytes; twenty thousand of them is still small, and it covers a whole working
     day. */
  var DAY_MAX = 20000;
  /* IDLE_STOP is gone on purpose: a session that goes quiet and comes back is the normal case for a phone, and it
     is exactly the return that has to be visible. */
  var lastEventAt = 0;
  var started = Date.now();

  var Q = [];                 /* the rows waiting to be written */
  var busy = false;           /* one write in flight at a time */
  var fails = 0;              /* consecutive failed writes */
  var writes = 0;             /* successful writes this session */
  var lastFlush = 0;
  var lastRoute = '';
  var lastRenderAt = 0;       /* when the v5 layer last drew — used by jump-back */
  var lastScroll = null;      /* {t, top} of the previous scroll tick */
  var gestureAt = 0;          /* last real touch — a move that follows one is his */
  var lastJumpLogged = 0;
  var lastKey = '', lastKeyAt = 0;

  /* a per-device daily count, so a runaway cannot empty the project's egress by itself */
  function dayKey(){ try { var d = new Date(); return 'mj_dbg_' + d.getFullYear() + d.getMonth() + d.getDate(); } catch (e) { return 'mj_dbg'; } }
  function dayCount(){ try { return Number(localStorage.getItem(dayKey()) || 0) || 0; } catch (e) { return 0; } }
  function dayAdd(n){ try { localStorage.setItem(dayKey(), String(dayCount() + (n || 0))); } catch (e) {} }

  /* ---------- tiny helpers, every one of them unable to throw ---------- */
  function iso() { try { return new Date().toISOString(); } catch (e) { return null; } }
  function now() { try { return Date.now(); } catch (e) { return 0; } }
  function str(v, n) { try { return String(v == null ? '' : v).slice(0, n || 160); } catch (e) { return ''; } }
  function int(v) { try { var x = Math.round(Number(v)); return isFinite(x) ? x : null; } catch (e) { return null; } }
  function routeNow() { try { return str((window.__V5 && window.__V5.route) || '', 120); } catch (e) { return ''; } }
  function savedRoute() { try { return str(localStorage.getItem('mj_v5_route') || '', 120); } catch (e) { return ''; } }
  function scr() { try { return document.querySelector('#v5 .v5-scr'); } catch (e) { return null; } }
  function idle(fn) {
    try {
      if (window.requestIdleCallback) return window.requestIdleCallback(fn, { timeout: 1500 });
      return setTimeout(fn, 60);
    } catch (e) { return null; }
  }

  /* ---------- the row ---------- */
  function add(phase, extra, nums) {
    try {
      var e = scr();
      var row = {
        device_ts: iso(),
        route: routeNow(),
        phase: str(phase, 40),
        want: null,
        got: null,
        scroll_height: null,
        client_height: null,
        render_in_window: null,
        document_hidden: null,
        doc_scroll: null,
        extra: { build: BUILD, ver: (function(){ try { return String(window.__mjPublic || ''); } catch (e) { return ''; } })(), t: Math.round(now() - started) }
      };
      try { row.document_hidden = !!document.hidden; } catch (x) {}
      /* ===== A SESSION THAT CANNOT NAME ITSELF STILL LEAVES A TRAIL =====
         Every diagnosis this morning came from one phone, because the other phone's session wrote nothing: the log
         row carried a person id, the person id was empty, and the row went nowhere. A random key per boot, kept in
         sessionStorage, is enough to tell two sessions apart — and it is written whatever the identity is. */
      try {
        var sk = '';
        try { sk = sessionStorage.getItem('mj_sk') || ''; } catch (x) {}
        if (!sk){ sk = 'sk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); try { sessionStorage.setItem('mj_sk', sk); } catch (x) {} }
        row.extra = row.extra || {};
        row.extra.sk = sk;
        row.extra.ua = String((navigator && navigator.userAgent) || '').slice(0, 60);
      } catch (x) {}
      try {
        var ds = document.scrollingElement || document.documentElement;
        row.doc_scroll = int(ds && ds.scrollTop);
      } catch (x) {}
      if (e) {
        row.got = int(e.scrollTop);
        row.scroll_height = int(e.scrollHeight);
        row.client_height = int(e.clientHeight);
      }
      if (nums) { for (var k in nums) { if (nums[k] !== undefined) { try { row[k] = nums[k]; } catch (x) {} } } }
      if (extra) { for (var j in extra) { try { row.extra[j] = extra[j]; } catch (x) {} } }
      /* the same fact twice in five seconds is one fact */
      /* ===== A TAG IS PART OF THE FACT =====
         «the same fact twice in five seconds is one fact» collapsed the boot's own ticks and every guard after them:
         tick-1s and tick-2s share a phase, a route and a null `got`, so only one survived. The tag or the gate is what
         tells two of them apart. */
      var key = String(phase) + '|' + row.route + '|' + String((nums && nums.got) || '') + '|' +
                String((extra && (extra.tag || extra.gate)) || '');
      var t0 = now();
      if (key === lastKey && t0 - lastKeyAt < 5000) return;
      lastKey = key; lastKeyAt = t0;
      lastEventAt = t0;
      if (Q.length >= MAX_QUEUE) Q.shift();
      Q.push(row);
    } catch (e) {}
  }

  /* ---------- the write ---------- */
  function flush(force) {
    try {
      if (busy || !Q.length) return;
      var t = now();
      if (!force && t - lastFlush < FLUSH_EVERY) return;
      /* QUIET SESSION: nothing new for ten minutes means nothing to say */
      /* no idle cut-off: quiet is not the same as closed */
      /* DAILY CAP: instrumentation must never be the thing that costs the project its quota */
      if (dayCount() >= DAY_MAX){
        /* ===== SILENCE MUST NEVER LOOK LIKE A WORKING PHONE =====
           One row says the cap was reached, with the count, and then it stops — so a session that went quiet because
           of a limit is a fact in the table instead of a gap that reads as «nothing happened». */
        if (!dayCapped){
          dayCapped = 1;
          try {
            add('debug-cap', { rows: dayCount(), at: new Date().toISOString() });
            var _rows = Q.slice(0, BATCH); Q.splice(0, _rows.length);
            send(_rows, function(){});
          } catch (x) {}
        }
        Q.length = 0; return;
      }
      lastFlush = t;
      var rows = Q.slice(0, BATCH);
      busy = true;
      send(rows, function (ok) {
        busy = false;
        if (ok) {
          Q.splice(0, rows.length);
          writes++;
          dayAdd(rows.length);
          fails = 0;
          if (Q.length) setTimeout(function () { flush(true); }, 250);
          return;
        }
        /* LOUD, AND NOT FORGOTTEN: the batch stays in the queue. One retry after two seconds,
           then a slow retry every fifteen so a bad network cannot turn into a busy loop. */
        fails++;
        try { console.error('[mj-debug] write failed #' + fails + ' — ' + Q.length + ' rows kept'); } catch (x) {}
        setTimeout(function () { flush(true); }, fails <= 2 ? 2000 : 15000);
      });
    } catch (e) { busy = false; }
  }
  function send(rows, done) {
    var finished = false;
    function once(ok) { if (finished) return; finished = true; try { done(ok); } catch (e) {} }
    try {
      var SB = window.SB;
      if (SB && typeof SB.from === 'function') {
        SB.from(TABLE).insert(rows).then(function (r) {
          if (r && r.error) { raw(rows, once); } else { once(true); }
        }, function () { raw(rows, once); });
        return;
      }
    } catch (e) {}
    raw(rows, once);
  }
  function raw(rows, once) {
    try {
      var u = window.SB_URL, k = window.SB_KEY;
      if (!u || !k) return once(false);
      fetch(u + '/rest/v1/' + TABLE, {
        method: 'POST',
        keepalive: true,
        headers: {
          'apikey': k,
          'Authorization': 'Bearer ' + k,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify(rows)
      }).then(function (r) { once(!!r && r.ok); }, function () { once(false); });
    } catch (e) { once(false); }
  }

  /* ---------- boot: where the app started, and where it was supposed to ---------- */
  add('boot', {
    saved: savedRoute(),
    standalone: (function () { try { return window.matchMedia('(display-mode: standalone)').matches; } catch (e) { return null; } })(),
    sw: (function () { try { return !!navigator.serviceWorker.controller; } catch (e) { return null; } })(),
    w: (function () { try { return window.innerWidth; } catch (e) { return null; } })(),
    h: (function () { try { return window.innerHeight; } catch (e) { return null; } })(),
    dpr: (function () { try { return window.devicePixelRatio; } catch (e) { return null; } })(),
    ua: str(navigator.userAgent, 140)
  });

  /* ---------- THE MICROPHONE, AND WHY IT REFUSES ----------
     Both phones say the mic is blocked and «allow» does not stick. Nothing in the app recorded the browser's own
     answer, so every guess about it was a guess. This wraps getUserMedia and writes the rejection as it happened:
     the error name (NotAllowedError is a block, NotFoundError is no device, NotReadableError is another app holding
     it, SecurityError is the wrong context), the permission state, whether the page is a secure context and
     whether it is running as an installed app. The build string rides on every row, so the report says which build
     it came from without anyone matching timestamps. */
  function micEnv(){
    return {
      secure: (typeof isSecureContext === 'boolean') ? isSecureContext : null,
      standalone: (function(){ try { return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch(e){ return null; } })(),
      api: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
      perm: null, permErr: ''
    };
  }
  function micProbe(tag){
    var out = micEnv(); out.tag = str(tag, 24);
    try {
      if (navigator.permissions && navigator.permissions.query){
        navigator.permissions.query({ name: 'microphone' }).then(function(p){
          out.perm = str(p && p.state, 24); add('mic-perm', out);
        }, function(e){ out.permErr = str(e && e.message); add('mic-perm', out); });
        return;
      }
    } catch(e){ out.permErr = str(e && e.message); }
    add('mic-perm', out);
  }
  try {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
      var gum0 = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = function(constraints){
        var rec = micEnv();
        rec.audio = !!(constraints && constraints.audio);
        rec.video = !!(constraints && constraints.video);
        try {
          return gum0(constraints).then(function(s){ add('mic-ok', rec); return s; }, function(e){
            rec.name = str((e && e.name) || '', 40);
            rec.msg = str((e && e.message) || '', 160);
            add('mic-denied', rec);
            micProbe('after-denial');
            throw e;
          });
        } catch(e){
          rec.name = str((e && e.name) || '', 40);
          add('mic-denied', rec);
          throw e;
        }
      };
    }
  } catch(e){}
  /* one reading at boot: the state without prompting for anything */
  setTimeout(function(){ try { micProbe('boot'); } catch(e){} }, 4000);

  /* ---------- every navigation, from and to ---------- */
  function watchRoute() {
    try {
      var r = routeNow();
      if (r && r !== lastRoute) {
        add('nav', { from: lastRoute, to: r, saved: savedRoute() });
        lastRoute = r;
      }
    } catch (e) {}
  }
  lastRoute = routeNow();
  setInterval(watchRoute, 400);

  /* the v5 layer exposes go()/back(); wrapping them gives the exact from/to and the reason */
  function wrapV5() {
    try {
      var V = window.__V5;
      if (!V || V.__mjWrapped) return false;
      if (typeof V.go === 'function') {
        var go0 = V.go;
        V.go = function () {
          var from = routeNow();
          var out;
          try { out = go0.apply(V, arguments); } catch (e) { add('go-threw', { msg: str(e && e.message), args: str(Array.prototype.join.call(arguments, ',')) }); throw e; }
          var to = routeNow();
          if (to !== from) add('nav', { from: from, to: to, why: 'go', arg: str(arguments[0]), history: !!arguments[1], fresh: !!arguments[2] });
          lastRoute = to;
          return out;
        };
      }
      if (typeof V.back === 'function') {
        var back0 = V.back;
        V.back = function () {
          var from = routeNow();
          var out;
          try { out = back0.apply(V, arguments); } catch (e) { add('back-threw', { msg: str(e && e.message) }); throw e; }
          add('back-call', { from: from, to: routeNow(), handled: !!out });
          lastRoute = routeNow();
          return out;
        };
      }
      if (typeof V.render === 'function') {
        var r0 = V.render;
        V.render = function () {
          try { lastRenderAt = now(); } catch (e) {}
          return r0.apply(V, arguments);
        };
      }
      try { V.__mjWrapped = true; } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  var wrapTries = 0;
  var wrapTimer = setInterval(function () {
    try {
      wrapTries++;
      if (wrapV5() || wrapTries > 240) clearInterval(wrapTimer);
    } catch (e) {}
  }, 250);

  /* ---------- the phone's own back button ----------
     Registered after the app's handler, so by the time this runs the app has already
     decided what the press means. What is recorded is the answer, not the guess. */
  try {
    window.addEventListener('popstate', function () {
      try {
        var before = lastRoute;
        setTimeout(function () {
          try {
            add('hw-back', {
              before: before,
              after: routeNow(),
              changed: before !== routeNow(),
              sheet: !!document.getElementById('v5-pgset-sheet'),
              layer: (function () { try { return document.querySelector('#drawer.open,#convo.open,#leads.open,#sheet.open,#posts.open,#notifs.open,#training.open,#pricing-screen[style*="flex"]') ? 1 : 0; } catch (e) { return null; } })()
            });
          } catch (e) {}
        }, 0);
      } catch (e) {}
    });
  } catch (e) {}

  /* ---------- the restore attempt, and what came of it ---------- */
  function watchRestore() {
    try {
      var V = window.__V5;
      if (!V || typeof V.restoreRoute !== 'function' || V.__mjRestore) return;
      var f0 = V.restoreRoute;
      V.restoreRoute = function () {
        var out;
        try { out = f0.apply(V, arguments); } catch (e) { add('restore-threw', { msg: str(e && e.message), want: savedRoute() }); throw e; }
        add('restore', { want: savedRoute(), got: routeNow(), ok: out === true });
        return out;
      };
      V.__mjRestore = true;
    } catch (e) {}
  }
  /* the app retries the restore on its own timers; the route five and twelve seconds in is
     the honest answer to «did the reload come back where he was» */
  [1200, 3000, 6000, 12000].forEach(function (ms) {
    setTimeout(function () {
      try {
        watchRestore();
        add('boot-route', { at: ms, route: routeNow(), saved: savedRoute() });
      } catch (e) {}
    }, ms);
  });

  /* ---------- the reads that keep coming back empty ----------
     The app exposes what each read returned; the raw names are read defensively
     because they are diagnostics, not a contract. Anything missing is recorded
     as missing rather than skipped — «no value» is itself an answer. */
  function snapshot(tag) {
    try {
      var out = { tag: tag };
      /* الأسماء دي من جوه الباندل نفسه: __grpRead هو قراءة الجروبات، و__msgRead قراءة الرسايل،
         و__presenceRead/__presenceProbe الحضور. أي اسم مش موجود بيتسجل «undefined» — وده برضه إجابة. */
      ['__aiRead', '__aiErr', '__aiLast', '__aiIds', '__grpRead', '__msgRead', '__presenceRead', '__presenceProbe', '__presenceDiag', '__sceneReady'].forEach(function (k) {
        try {
          var v = window[k];
          if (v === undefined) { out[k] = 'undefined'; return; }
          if (v === null) { out[k] = null; return; }
          if (typeof v === 'object') {
            var j = JSON.stringify(v);
            out[k] = j.length > 600 ? (j.slice(0, 600) + '…') : j;
            return;
          }
          out[k] = str(v, 120);
        } catch (e) { out[k] = 'unreadable'; }
      });
      try { out.route = routeNow(); } catch (e) {}
      /* THE DOT IS `.tm-on`, NOT `.hm-dot`. This counted a selector that no longer exists, so the row said «0
         online» whatever the screen showed — a diagnostic that lies is worse than none. It now counts the dot the
         rows actually draw, the pill's own number, and himself. */
      try { out.online = (document.querySelectorAll('#v5 .tm-on, #v5 [data-online="1"]').length); } catch (e) {}
      try {
        var _pill = document.querySelector('#v5 .hm-pill.ok b');
        out.onlinePill = _pill ? str(_pill.textContent, 12) : null;
        out.onlineMine = (function(){ try { return window.__app && window.__app.DB ? String(window.__app.DB.people.length) : null; } catch(e){ return null; } })();
      } catch (e) {}
      add('reads', out);
    } catch (e) {}
  }
  [8000, 20000, 45000].forEach(function (ms) { setTimeout(function () { snapshot(ms); }, ms); });

  /* ---------- failed requests: the error code, not the guess ---------- */
  try {
    var f = window.fetch;
    if (typeof f === 'function' && !f.__mjWrapped) {
      var wrapped = function (input, init) {
        var url = '';
        try { url = str(typeof input === 'string' ? input : (input && input.url), 180); } catch (e) {}
        /* the reporter's own write is not app traffic: recording its failures would record itself */
        if (url.indexOf('/rest/v1/debug_log') >= 0) return f.apply(this, arguments);
        var p;
        try { p = f.apply(this, arguments); } catch (e) {
          add('http', { url: url, err: str(e && e.name) + ':' + str(e && e.message, 80) });
          throw e;
        }
        try {
          p.then(function (r) {
            try {
              if (r && r.ok === false) {
                var path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
                add('http', { url: str(path, 120), status: r.status });
              }
            } catch (e) {}
          }, function (e) {
            try {
              var path2 = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
              add('http', { url: str(path2, 120), err: str(e && e.name) + ':' + str(e && e.message, 80) });
            } catch (x) {}
          });
        } catch (e) {}
        return p;
      };
      wrapped.__mjWrapped = true;
      window.fetch = wrapped;
    }
  } catch (e) {}

  /* ---------- uncaught errors ---------- */
  try {
    window.addEventListener('error', function (e) {
      try {
        add('error', {
          msg: str(e && e.message, 200),
          src: str(e && e.filename, 100),
          line: int(e && e.lineno),
          col: int(e && e.colno)
        });
      } catch (x) {}
    });
  } catch (e) {}
  try {
    window.addEventListener('unhandledrejection', function (e) {
      try {
        var r = e && e.reason;
        add('error', { rej: str((r && (r.message || r)) || 'rejection', 200), kind: str(r && r.name, 40) });
      } catch (x) {}
    });
  } catch (e) {}

  /* ---------- the jump: a backwards move that no finger asked for ----------
     The complaint is that the page snaps up on its own. This records only that case:
     the container moved up by more than 100 px inside 300 ms, and no touch happened
     in the 500 ms before it. One row every five seconds at most. */
  try {
    document.addEventListener('touchstart', function () { gestureAt = now(); }, { passive: true, capture: true });
    document.addEventListener('touchmove', function () { gestureAt = now(); }, { passive: true, capture: true });
  } catch (e) {}
  try {
    document.addEventListener('scroll', function (ev) {
      try {
        var t = ev.target;
        if (!t || !t.classList || !t.classList.contains('v5-scr')) return;
        var top = int(t.scrollTop);
        var when = now();
        var prev = lastScroll;
        lastScroll = { t: when, top: top };
        if (!prev) return;
        var moved = prev.top - top;
        if (moved < 100) return;
        if (when - prev.t > 300) return;
        if (when - gestureAt < 500) return;          /* his finger did it */
        if (when - lastJumpLogged < 5000) return;    /* one row per five seconds */
        lastJumpLogged = when;
        add('jump-back', {
          from: prev.top,
          to: top,
          ms: when - prev.t,
          render_ms: lastRenderAt ? (when - lastRenderAt) : null
        }, {
          want: prev.top,
          got: top,
          scroll_height: int(t.scrollHeight),
          client_height: int(t.clientHeight),
          render_in_window: !!(lastRenderAt && when - lastRenderAt < 300)
        });
      } catch (e) {}
    }, { passive: true, capture: true });
  } catch (e) {}

  /* ---------- المشهد: مين نايم على المكتب ----------
     محمد شاف موظف مستلقي على ترابيزة في صورة 01:54. مش هخمّن مين: بنقرا، لكل موظف في المشهد،
     ارتفاعه عن الأرض، مقياسه، وزاوية «فوق» بتاعته. الواقف/القاعد `up.y` قريب من ١، واللي نايم قريب
     من ٠. صف واحد لكل محاولة، وبس لو المشهد اتحمّل فعلًا. */
  function sceneSnapshot(tag){
    try {
      var A = window.__app;
      if (!A || !A.charObjects) { return; }
      var co = (typeof A.charObjects === 'function') ? A.charObjects() : A.charObjects;
      if (!co || typeof co !== 'object') return;
      var T = window.THREE;
      var rows = [];
      Object.keys(co).forEach(function (k) {
        try {
          var c = co[k] || {};
          var g = c.group || c.obj || c.root || c.mesh || null;
          if (!g || !g.position) return;
          var y = Math.round((Number(g.position.y) || 0) * 1000) / 1000;
          var s = Math.round((Number(g.scale && g.scale.y) || 1) * 1000) / 1000;
          var upY = null;
          if (T && T.Vector3 && g.quaternion){
            var q = g.quaternion;
            try { if (g.getWorldQuaternion) q = g.getWorldQuaternion(new T.Quaternion()); } catch (e) {}
            upY = Math.round(new T.Vector3(0, 1, 0).applyQuaternion(q).y * 100) / 100;
          }
          /* ===== الوضعية، مش التحويل =====
             كل الـ27 عندهم y=0 وs=1 وup=1 — يعني مفيش موظف متحوّل غلط. اللي مستلقي على الترابيزة
             يبقى جسمه نفسه في وضعية النوم: الصندوق المحيط بيه بيبان عريض وقصير. القياس ده بيمسك
             الوضعية من غير ما نلمس الميكسر: ارتفاع الصندوق مقابل عمقه. القاعد/الواقف ارتفاعه أكبر. */
          var bb = null;
          if (T && T.Box3){
            try {
              var box = new T.Box3().setFromObject(g);
              if (box && isFinite(box.max.y) && isFinite(box.min.y)){
                var sz = new T.Vector3(); box.getSize(sz);
                bb = { dy: Math.round(sz.y * 100) / 100, dz: Math.round(sz.z * 100) / 100, dx: Math.round(sz.x * 100) / 100 };
              }
            } catch (e) {}
          }
          rows.push({ k: str(k, 24), y: y, s: s, up: upY, bb: bb });
        } catch (e) {}
      });
      if (!rows.length) return;
      var odd = rows.filter(function (r) { return (r.up !== null && Math.abs(r.up) < 0.5) || r.y < -0.05 || r.y > 1.4; });
      /* اللي نايم: صندوقه أقصر من نص الطول المعتاد، أو عرضه أكبر من ارتفاعه */
      var lying = rows.filter(function (r) { return r.bb && (r.bb.dy < 1.0 || r.bb.dx > r.bb.dy * 1.4 || r.bb.dz > r.bb.dy * 1.4); });
      add('scene', { tag: tag, chars: rows.length, odd: odd, lying: lying, all: rows.length <= 27 ? rows : rows.slice(0, 27) });
    } catch (e) {}
  }
  [12000, 22000, 40000].forEach(function (ms) {
    setTimeout(function () { try { if (window.__sceneReady) sceneSnapshot(ms); } catch (e) {} }, ms);
  });

  /* ---------- when to write ---------- */
  setInterval(function () { flush(false); }, FLUSH_EVERY);
  try {
    document.addEventListener('visibilitychange', function () {
      try { if (document.hidden) flush(true); } catch (e) {}
    });
  } catch (e) {}
  try { window.addEventListener('pagehide', function () { flush(true); }); } catch (e) {}

  /* ---------- what the harness and I can ask it ---------- */
  try {
    window.__mjDbg = {
      __ready: true,
      build: BUILD,
      log: function (phase, extra) { add(phase, extra); flush(true); },
      flush: function () { flush(true); },
      queue: function () { return Q.slice(); },
      health: function () { return { build: BUILD, queued: Q.length, busy: busy, fails: fails, writes: writes, route: routeNow() }; }
    };
  } catch (e) {}
})();
