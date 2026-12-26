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
   كان الغطاء بيشيل نفسه بعد ٢.٥ ثانية (و٤ كحد أقصى) سواء المكتب رسم ولا لأ. على تليفون محمد الشِل
   كان جاهز والكانفس أبيض، فالغطاء مشي وساب مستطيل أبيض لخمس دقايق. دلوقتي:
   - الغطاء بيفضل لحد أول فريم حقيقي (`__sceneReady` = اتنين فريم ورا بعض بعد الرسم)، مش لحد مؤقت.
   - الشريط نسبة حقيقية: سكريبتات الصفحة، وبعدها ملفات الشخصيات (`__castRig.filesDone/filesTotal`).
   - لو الأصول خلصت (أو عدّى ١٢ ثانية) ومافيش أول فريم في ٥ ثواني: رسالة وزرار «إعادة تحميل».
     ومرة واحدة بس في الجلسة بيعمل reload تلقائي — بعدها الزرار، عشان مايدخلش في لوب.
   - شاشة الدخول مش فيها مشهد: الغطاء بيختفي فورًا عشان مايحجبش الزرار.
   - أي لمسة على الغطاء بتشيله: لو هو عايز يشوف بنفسه، مش هنقفله. */
(function () {
  if (window.__mjBootCover) return;
  var el = document.createElement('div');
  el.id = 'mj-boot-cover';
  el.setAttribute('style',
      'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;'
    + 'flex-direction:column;gap:14px;background:#0E1B2A;color:#E8EEF6;font-family:inherit;'
    + 'transition:opacity .25s;direction:rtl');
  el.innerHTML =
      '<img src="logo-mark.png" alt="" style="width:64px;height:64px;border-radius:16px">'
    + '<div id="mj-boot-word" style="font-size:15px;letter-spacing:.2px">بنجهّز المكتب…</div>'
    + '<div style="width:200px;height:4px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden">'
    +   '<i id="mj-boot-bar" style="display:block;height:100%;width:3%;background:#e6b64c;transition:width .3s"></i>'
    + '</div>'
    + '<div id="mj-boot-err" style="display:none;max-width:250px;text-align:center;font-size:12.5px;line-height:1.9;color:#ffb7ab"></div>';

  var word = null, bar = null, errBox = null, gone = false, dead = false, shown = true;
  var t0 = Date.now(), stallFrom = 0;

  /* ===== «READY» بيتأكد من الزجاج، مش من العلم =====
     `__sceneReady` بيتحط لما حلقة الرسم تعدّي مرتين من غير استثناء، وده مش دليل إن في بكسل اترسم على
     الشاشة: كانفس بكونتكست ميت بيرسم من غير استثناء. فالسؤال هنا بيتأكد من الـcontext نفسه ومن علم
     الفشل اللي الـapp بيحطه، ولو أي واحد منهم بيقول فشل الغطاء بيفضل وبيوصل للرسالة والزرار. */
  function sceneReady() {
    try {
      if (!window.__sceneReady) return false;
      if (window.__sceneFail) return false;
      var R = window.__renderer;
      if (R && R.getContext) { try { if (R.getContext().isContextLost()) return false; } catch (e) {} }
      return true;
    } catch (e) { return false; }
  }
  /* ===== شاشة الدخول = اللي بتبان، مش اللي في الـDOM =====
     الشرط القديم كان `querySelector('input[type=password]')`، وخانة الباسورد `#lk-pass` موجودة في الصفحة
     دايمًا ولو شاشة الدخول مخفية — عرضها صفر. فالمتحقق كان بيقول «دي شاشة الدخول» في كل فتحة، والغطاء كان
     بيشيل نفسه في أول ١٥٠ مللي ثانية. يعني الغطاء اللي المفروض يستر المكتب الأبيض ماكانش بيظهر أصلًا.
     الشرط دلوقتي: شاشة القفل ظاهرة فعلًا، أو خانة الباسورد ليها مساحة على الشاشة. */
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
  /* ===== النسبة من المراحل الحقيقية، والكلام بيقول هو مستني إيه =====
     The percentage came from the script tags only, so it reached 40% at ~1.3s and then sat there for the whole
     time the app bundle was executing — a bar that stops moving is indistinguishable from a bar that is stuck,
     and he watches this on a phone slower than the box it was written on. The stages now come from
     `__bootProgress` (script loads, renderer built, first frame, scene ready) and the line under the bar names
     the stage instead of guessing. When a stage really is finished, the number moves; when nothing has finished,
     it does not move and the words say what is being worked on. */
  function pct() {
    var p = 0.05;
    try {
      var b = window.__bootProgress ? window.__bootProgress() : null;
      if (b && b.total) {
        var sp = (b.pct != null) ? b.pct : 0.40 * Math.min(1, (b.done || 0) / b.total);
        if (sp > p) p = sp;
      }
    } catch (e) {}
    try {
      var r = window.__castRig;
      if (r && r.filesTotal) {
        var cp = 0.40 + 0.55 * Math.min(1, (r.filesDone || 0) / r.filesTotal);
        if (cp > p) p = cp;
      }
    } catch (e) {}
    return Math.min(0.95, p);
  }
  function hide(why) {
    if (gone) return;
    /* ===== شاشة الدخول مش آخر الشغل · THE LOGIN SCREEN IS NOT THE END =====
       The app shows the lock screen while it restores the session, and only then swaps in the office — which is
       the moment the canvas is white and nothing says why. Tearing the cover down at `login` re-opened exactly
       the hole he photographed. So at `login` the cover only goes transparent and stops catching taps: the
       form underneath works, and the cover comes back by itself if the office route appears before a frame. */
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
  /* ===== «فيه مشكلة» مش أول حاجة نقولها · FIFTEEN SECONDS, AND A WAY TO WAIT =====
     Five seconds was wrong. On his phone the shader compile after the last GLB can take longer than that, so
     the message would have appeared over an office that was about to draw — and a photographed «برضه باظ» is
     worse than a white canvas he never mentions. The window is fifteen seconds now, nothing reloads by
     itself (a reload would throw away everything the phone has already fetched), and the message carries two
     buttons: «استنى شوية» closes it and gives the office another fifteen seconds, «إعادة تحميل» starts over. */
  function fail() {
    if (dead) return;
    dead = true;
    try { clearInterval(iv); } catch (e) {}
    try {
      if (bar) bar.parentNode.style.display = 'none';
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
        try { if (bar) bar.parentNode.style.display = ''; } catch (e) {}
        try { if (word) word.textContent = 'بنجهّز المكتب…'; } catch (e) {}
        stallFrom = Date.now();                 /* another fifteen seconds, then it asks again */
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
    /* back from the login screen into an office that has not drawn yet: the cover returns, and the stall clock
       starts again from here — the seconds spent on the login form are not the office's seconds */
    if (!shown) {
      shown = true; stallFrom = 0; t0 = Date.now();
      try { el.style.opacity = '1'; el.style.pointerEvents = 'auto'; } catch (e) {}
    }
    var p = pct();
    try { if (bar) bar.style.width = Math.round(p * 100) + '%'; } catch (e) {}
    try {
      if (word) {
        var w = (window.__bootWord ? window.__bootWord() : '');
        if (!w) w = p < 0.4 ? 'بنجهّز المكتب…' : 'بنركّب الناس…';
        if (word.textContent !== w) word.textContent = w;
      }
    } catch (e) {}
    /* ===== لا reload والتطبيق لسه بينزل · NEVER RELOAD WHILE THE APP IS STILL ARRIVING =====
       A plain clock said «twelve seconds and no frame» and would have reloaded a slow phone in the middle of
       its own download — losing everything it had already fetched and starting again. The gate is the network
       telling us it is done: every script the page asked for has loaded. Only then does a missing frame mean
       the drawing failed. Twenty seconds is the floor, not the trigger. */
    var sp = 0;
    try {
      var bp = window.__bootProgress ? window.__bootProgress() : null;
      if (bp && bp.total) sp = (bp.done || 0) / bp.total;
    } catch (e) {}
    var loaded = p >= 0.94 || (sp >= 1 && (Date.now() - t0) > 20000);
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
    errBox = document.getElementById('mj-boot-err');
    try {
      el.addEventListener('pointerdown', function () { hide('touch'); }, { passive: true, once: true });
    } catch (e) {}
    iv = setInterval(tick, 150);
    tick();
  }
  attach();
})();
