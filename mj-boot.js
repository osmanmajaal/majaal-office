/* ===== الافتتاح على المكتب =====
   محمد: «التطبيق بيفتح على صفحة الرسايل لحظة قبل المكتب». السبب إن الراوت المحفوظ بيترسم
   قبل ما الكانفس يرسم أول فريم. الحل: غطاء بهوية مجال يستر أي حاجة قبل أول فريم للمكتب،
   ويشيل نفسه أول ما `__sceneReady` يبقى true. */
/* ===== أول شاشة بعد الفتح = المكتب، مش المحادثات =====
   محمد: «بيفتح على الرسايل وبعدين يروح المكتب». الافتراضي في الشل هو المشهد، فحاجة بتروح للمحادثات
   في أول ثانية (ذاكرة تاب أو استرجاع). القاعدة هنا: في أول ٤ ثواني من الفتحة، ولو هو ما دوسش حاجة،
   أي شاشة محادثات بتترد والمشهد بيرجع. بعد أول دوسة بنسيبه حر — ده رجوع تلقائي مش تنقل بيوزر. */
(function () {
  var TOUCHED = false;
  ['pointerdown','keydown','touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function () { TOUCHED = true; }, { passive: true, once: true });
  });
  /* أسماء الراوت في الشل: 'chats' هو المحادثات (شوف v5-ui سطر ٩٥٤)، ومعاه أي اسم تاني بيتقال عليه */
  var CONVO = { chats: 1, chat: 1, messages: 1, conversations: 1, thread: 1, inbox: 1 };
  var t0 = Date.now();
  var iv = setInterval(function () {
    try {
      if (TOUCHED || Date.now() - t0 > 4000) { clearInterval(iv); return; }
      var V = window.__V5;
      if (!V || typeof V.go !== 'function') return;
      var cur = String(V.route || '');
      if (CONVO[cur]) { V.go('scene'); }
    } catch (e) {}
  }, 250);
})();

/* ===== الغطاء تقرير عن التحميل، مش مؤقت =====
   محمد: الغطاء كان بيعدّي على المكتب الأبيض ويسيب مستطيل أبيض. دلوقتي بيفضل لحد أول فريم حقيقي.
   ===== الشريط بقى بيقول الحقيقة، والنقط بتقول إننا لسه شغالين =====
   The measured boot, 390x844, live 2.0.93: files in hand by ~1.3s, then ONE blocking render of 6-8s
   compiling 15 shader programs (DCL lands at the end of it), then cast files and the shell until the
   office is usable. Nothing on the main thread can repaint inside that render, so:
   - every number below comes from a real count (scripts fetched, cast files fetched). No easing, no timer.
   - the dots are a compositor animation (transform/opacity only), which keeps moving while the main
     thread is blocked. They mean «still working», they are not progress and they never claim a percentage.
   - when there is no real fraction to show, the bar is hidden instead of holding an invented number. */
(function () {
  if (window.__mjBootCover) return;
  var el = document.createElement('div');
  el.id = 'mj-boot-cover';
  el.setAttribute('style',
      'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;'
    + 'flex-direction:column;gap:14px;background:#0E1B2A;color:#E8EEF6;font-family:inherit;'
    + 'transition:opacity .25s;direction:rtl');
  el.innerHTML =
      '<style>'
    + '@keyframes mjb-dot{0%{transform:translateY(0);opacity:.32}50%{transform:translateY(-6px);opacity:1}100%{transform:translateY(0);opacity:.32}}'
    + '#mj-boot-dots{display:flex;gap:6px;height:12px;align-items:center;justify-content:center;margin-top:-2px}'
    + '#mj-boot-dots i{width:6px;height:6px;border-radius:99px;background:#e6b64c;display:block;'
    +   'animation:mjb-dot 1.15s ease-in-out infinite;will-change:transform,opacity}'
    + '#mj-boot-dots i:nth-child(2){animation-delay:.16s}#mj-boot-dots i:nth-child(3){animation-delay:.32s}'
    + '</style>'
    + '<img src="logo-mark.png" alt="" style="width:64px;height:64px;border-radius:16px">'
    + '<div id="mj-boot-word" style="font-size:15px;letter-spacing:.2px">بنجهّز المكتب…</div>'
    + '<div id="mj-boot-track" style="width:200px;height:4px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden">'
    +   '<i id="mj-boot-bar" style="display:block;height:100%;width:0%;background:#e6b64c;transition:width .3s"></i>'
    + '</div>'
    + '<div id="mj-boot-dots"><i></i><i></i><i></i></div>'
    + '<div id="mj-boot-err" style="display:none;max-width:250px;text-align:center;font-size:12.5px;line-height:1.9;color:#ffb7ab"></div>';

  var word = null, bar = null, track = null, errBox = null, gone = false, dead = false, shown = true;
  var t0 = Date.now(), stallFrom = 0;

  /* ===== الحقيقة: عدّ الملفات من الريسورس تايمنج، مش من الأحداث =====
     The old counter started at zero for scripts whose load event had already fired before it attached
     its listeners (measured: it stopped at 11 of 12 and held 83% forever). A script with a resource
     timing entry has been fetched, whoever was listening. */
  function pathOf(u) {
    try { var a = document.createElement('a'); a.href = u; return a.pathname; } catch (e) { return String(u).split('?')[0]; }
  }
  function files() {
    try {
      var list = [].slice.call(document.querySelectorAll('script[src]'));
      if (!list.length) return null;
      var seen = {};
      try {
        performance.getEntriesByType('resource').forEach(function (e) {
          if (e.initiatorType && e.initiatorType !== 'script') return;
          seen[pathOf(e.name)] = 1;
        });
      } catch (e) {}
      var done = 0;
      for (var i = 0; i < list.length; i++) {
        var s = list[i], u = pathOf(s.getAttribute('src') || '');
        if (s.__bd || seen[u]) done++;
      }
      return { done: done, total: list.length };
    } catch (e) { return null; }
  }
  function sceneReady() {
    try {
      if (!window.__sceneReady) return false;
      if (window.__sceneFail) return false;
      var R = window.__renderer;
      if (R && R.getContext) { try { if (R.getContext().isContextLost()) return false; } catch (e) {} }
      return true;
    } catch (e) { return false; }
  }
  function loginUp() {
    try {
      var l = document.getElementById('lock');
      if (l) {
        var cs = getComputedStyle(l);
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && l.getBoundingClientRect().height > 0) return true;
      }
      var e = document.querySelector('input[type=password]');
      if (!e) return false;
      var r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    } catch (err) { return false; }
  }
  function onOffice() {
    try {
      var r = String((window.__V5 && window.__V5.route) || '');
      return !r || r === 'scene' || r === 'office';
    } catch (e) { return true; }
  }
  function shellUp() {
    try { return !!(document.body && document.body.getAttribute('data-boot') === 'ready'); } catch (e) { return false; }
  }
  /* ===== المراحل، كل واحدة مربوطة بإشارة حقيقية · REAL SIGNALS ONLY =====
     No percentage is invented. The only bar shown is the one whose meaning is exact: how many of the
     people files have been downloaded. While the shader compiles block the thread there is nothing true
     to count, so the cover says «بنبني المكتب» and the dots keep moving — «still working», not progress. */
  function stage() {
    var cast = window.__castRig;
    var cp = (cast && cast.filesTotal) ? Math.min(1, (cast.filesDone || 0) / cast.filesTotal) : 0;
    /* the renderer object exists from inside the blocking script; before it exists the cover can only
       honestly say «getting the office ready» — fetching and building are the same phase from here */
    if (!window.__renderer && !window.__sceneReady && !cp && !shellUp()) {
      return { bar: null, text: 'بنجهّز المكتب…' };
    }
    if (cast && cast.filesTotal && cp < 1) return { bar: cp, text: 'بنركّب الناس…' };
    if (!shellUp()) return { bar: null, text: 'بنجهّز الشاشات…' };
    return { bar: null, text: 'لحظة…' };
  }
  function paint() {
    var s = stage();
    try { if (word) word.textContent = s.text; } catch (e) {}
    try {
      if (!track) return;
      if (s.bar === null) { track.style.display = 'none'; return; }
      track.style.display = '';
      if (bar) bar.style.width = Math.round(s.bar * 100) + '%';
    } catch (e) {}
  }

  function hide(why) {
    if (gone) return;
    if (why === 'login') {
      try { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } catch (e) {}
      shown = false;
      return;
    }
    gone = true;
    try { clearInterval(iv); } catch (e) {}
    try { el.style.opacity = '0'; } catch (e) {}
    setTimeout(function () { try { if (el.parentNode) el.parentNode.removeChild(el); } catch (e) {} }, 260);
    try { window.__mjBootHidden = why || 'ready'; } catch (e) {}
  }
  function fail() {
    if (dead) return;
    dead = true;
    try { clearInterval(iv); } catch (e) {}
    try {
      if (track) track.style.display = 'none';
      if (word) word.textContent = 'المكتب مش بيرسم على الجهاز ده';
      if (errBox) {
        errBox.style.display = 'block';
        errBox.textContent = 'الملفات وصلت، بس أول فريم ماجاش. جرّب تستنى شوية الأول.';
      }
      var row = document.createElement('div');
      row.id = 'mj-boot-actions';
      row.style.cssText = 'display:flex;gap:10px;margin-top:4px;direction:rtl';
      var wait = document.createElement('button');
      wait.type = 'button'; wait.textContent = 'استنى شوية';
      wait.style.cssText = 'padding:11px 18px;border-radius:12px;border:1px solid rgba(230,182,76,.7);'
        + 'background:transparent;color:#e6b64c;font:700 13px/1.4 system-ui,-apple-system,sans-serif;cursor:pointer';
      wait.onclick = function () {
        try { dead = false; } catch (e) {}
        try { row.parentNode.removeChild(row); } catch (e) {}
        try { if (errBox) errBox.style.display = 'none'; } catch (e) {}
        try { if (track) track.style.display = ''; } catch (e) {}
        try { if (word) word.textContent = 'بنجهّز المكتب…'; } catch (e) {}
        stallFrom = Date.now();
        try { iv = setInterval(tick, 150); } catch (e) {}
        tick();
      };
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = 'إعادة تحميل';
      b.style.cssText = 'padding:11px 18px;border-radius:12px;border:0;background:#e6b64c;'
        + 'color:#1a1204;font:700 13px/1.4 system-ui,-apple-system,sans-serif;cursor:pointer';
      b.onclick = function () { location.reload(); };
      row.appendChild(wait); row.appendChild(b);
      el.appendChild(row);
      try { window.__mjBootFail = true; } catch (e) {}
    } catch (e) {}
  }
  function tick() {
    if (gone || dead) return;
    if (loginUp()) return hide('login');
    if (sceneReady()) return hide('scene');
    if (!onOffice()) return hide('route');
    if (!shown) {
      shown = true; stallFrom = 0; t0 = Date.now();
      try { el.style.opacity = '1'; el.style.pointerEvents = 'auto'; } catch (e) {}
    }
    paint();
    /* ===== لا reload والتطبيق لسه بينزل ===== */
    var sp = 0;
    try {
      var f = files();
      if (f && f.total) sp = f.done / f.total;
    } catch (e) {}
    var loaded = sp >= 1 && (Date.now() - t0) > 20000;
    if (loaded) {
      if (!stallFrom) stallFrom = Date.now();
      else if (Date.now() - stallFrom > 15000) return fail();
    }
  }

  var iv = 0;
  function attach() {
    if (!document.body) return setTimeout(attach, 10);
    document.body.appendChild(el);
    window.__mjBootCover = el;
    word = document.getElementById('mj-boot-word');
    bar = document.getElementById('mj-boot-bar');
    track = document.getElementById('mj-boot-track');
    errBox = document.getElementById('mj-boot-err');
    try {
      el.addEventListener('pointerdown', function () { hide('touch'); }, { passive: true, once: true });
    } catch (e) {}
    iv = setInterval(tick, 150);
    tick();
  }
  attach();
})();
