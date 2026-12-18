/* ============================================================
   mh-hire.js — "ضيف موظف" — create a real employee from inside the office.

   Self-contained. One script tag, one stylesheet. It touches nothing that
   already exists: it reads window.__app (the app's own export), writes one
   row into `employees`, and lets the app's own loader place the person.

   Contract it relies on (all of it is the app's, none of it is new):
     employees columns : id, name, kind, role_key, desk_id, gender, phone,
                         hair_style, glasses, method, department_id, data(jsonb)
    kind              : 'human'. The office adds real people, and every screen that splits the staff
                        reads this column. Without it a person hired here is a real person on one
                        screen and an AI employee on another, which is one row giving two answers.
     data.portrait     : the face (2D avatar today, head texture input later)
     data.bio          : the line under the name on the employee card
     desk_id           : which desk the scene seats them at
     department_id     : which strip on the floor is theirs
     role_key          : one of ROLES — drives the label, the colour and the outfit

   Optional, and used when the app exposes them (they cost one line in the
   __app export and remove every duplicated list below):
     __app.ROLES, __app.DEPT_AR, __app.defaultMethod
   ============================================================ */
(function () {
  'use strict';
  if (window.MajaalHire) return;

  var A = function () { return window.__app || {}; };

  /* ---- the app's own lists, mirrored only as a fallback ------------------ */
  var FALLBACK_ROLES = {
    manager:    { label: 'مدير الشركة',        short: 'مدير الشركة' },
    hr:         { label: 'HR — موارد بشرية',   short: 'HR' },
    accounting: { label: 'محاسب',              short: 'محاسب' },
    design:     { label: 'مصمم جرافيك',        short: 'تصميم' },
    content:    { label: 'محتوى وكوبي',        short: 'محتوى' },
    social:     { label: 'سوشيال ميديا',       short: 'سوشيال' },
    media:      { label: 'ميديا ومونتاج',      short: 'ميديا' },
    video:      { label: 'فيديو',              short: 'فيديو' },
    developer:  { label: 'مطور',               short: 'مطور' },
    frontend:   { label: 'مطور واجهات',        short: 'فرونت' },
    backend:    { label: 'مطور باك إند',       short: 'باك' },
    uiux:       { label: 'مصمم UI/UX',         short: 'UI/UX' },
    qa:         { label: 'مختبر QA',           short: 'QA' },
    security:   { label: 'سايبر سيكيورتي',     short: 'سكيورتي' },
    dataentry:  { label: 'داتا انتري',         short: 'داتا انتري' },
    sales:      { label: 'تنفيذي مبيعات',      short: 'مبيعات' },
    saleslead:  { label: 'قائد فريق المبيعات', short: 'قائد المبيعات' },
    telesales:  { label: 'تيلي سيلز',          short: 'تيلي' },
    research:   { label: 'بحث ونشر',           short: 'بحث' },
    legal:      { label: 'قانوني',             short: 'قانوني' }
  };
  var FALLBACK_DEPTS = { ops: 'التشغيل', dev: 'التطوير', sales: 'المبيعات', accounts: 'الحسابات', hr: 'الموارد البشرية' };
  /* department_id as the database spells it -> the floor strip that department owns */
  var DEPT_ZONE = { ops: 'operations', dev: 'development', sales: 'sales', accounts: 'accounts', hr: 'hr' };

  var ROLES = function () { return (A().ROLES) || FALLBACK_ROLES; };
  var DEPT_AR = function () { return (A().DEPT_AR) || FALLBACK_DEPTS; };

  /* which roles belong to which department — the app has no such map, so the
     form offers every role and lets the department be chosen on its own. A
     mismatch is allowed: he may want a designer in the sales room. */

  var S = null;
  var root = null;

  function reset() {
    S = { step: 1, name: '', role: '', dept: '', gender: '', photo: '', bio: '', phone: '', busy: false, err: '', made: null, desk: null,
          acct: { busy: false, err: '', link: '', user: '' } };
  }
  reset();

  var esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };

  function app_toast(msg) { try { var a = A(); if (a.toast) a.toast(msg); } catch (e) {} }

  function rid() {
    var h = '';
    try { h = (window.crypto && crypto.randomUUID) ? crypto.randomUUID().replace(/-/g, '').slice(0, 8) : ''; } catch (e) {}
    if (!h) h = Math.random().toString(36).slice(2, 10);
    return 'p-' + h;
  }

  function roleLabel(key) {
    var r = ROLES()[key];
    return (r && (r.short || r.label)) || '';
  }
  function roleFull(key) {
    var r = ROLES()[key];
    return (r && r.label) || key || '';
  }
  function deptLabel(key) { return (DEPT_AR()[key] || key || ''); }

  /* ---- seats: what the scene is actually using right now ------------------
     charObjects is the live map of who is standing where; it is mutated in
     place by placeAll, so it never goes stale the way a captured DB can. */
  function occupancy() {
    var app = A(), taken = {};
    var chars = app.charObjects || {};
    Object.keys(chars).forEach(function (id) {
      var c = chars[id];
      if (c && c.deskId) taken[c.deskId] = 1;
    });
    try { (app.DB && app.DB.people || []).forEach(function (p) { if (p && p.deskId) taken[p.deskId] = 1; }); } catch (e) {}
    return taken;
  }

  /* where the app itself would seat this person: the app's own rule, not a copy of it */
  function previewSeat() {
    var taken = occupancy();
    try {
      if (typeof window.__seatTest === 'function') return window.__seatTest(S.dept, S.role, taken) || null;
    } catch (e) {}
    return freeDesk(S.dept, taken);
  }
  function freeDesk(dept, taken) {
    var app = A();
    var zones = {};
    try { zones = (app.zones ? app.zones() : {}) || {}; } catch (e) { zones = {}; }
    var key = DEPT_ZONE[dept] || dept;
    var z = zones[key];
    if (z && z.desks) {
      var f = z.desks.filter(function (id) { return !taken[id]; });
      if (f.length) return f[0];
    }
    /* the department strip is full: the open block first, then anywhere free.
       Nothing free at all returns null and the scene stands them at a counter —
       the app already handles that, and the success screen says so in words. */
    if (zones.open && zones.open.desks) {
      var o = zones.open.desks.filter(function (id) { return !taken[id]; });
      if (o.length) return o[0];
    }
    var all = [];
    Object.keys(zones).forEach(function (k) { all = all.concat(zones[k].desks || []); });
    var any = all.filter(function (id) { return !taken[id]; });
    return any.length ? any[0] : null;
  }

  /* ---- markup ------------------------------------------------------------ */
  function dots() {
    var out = '';
    for (var i = 1; i <= 3; i++) out += '<i class="mh-dot' + (i === S.step ? ' on' : '') + (i < S.step ? ' done' : '') + '"></i>';
    return '<div class="mh-dots">' + out + '</div>';
  }

  function head(title, sub) {
    return '<div class="mh-head">' +
      '<button class="mh-x" data-mh="close" aria-label="إغلاق">✕</button>' +
      '<div class="mh-ht"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>' +
      '</div>' + dots();
  }

  function step1() {
    var roles = ROLES();
    var keys = Object.keys(roles);
    var roleChips = keys.map(function (k) {
      return '<button class="mh-chip' + (S.role === k ? ' on' : '') + '" data-mh="role:' + esc(k) + '">' + esc(roles[k].short || roles[k].label) + '</button>';
    }).join('');
    var depts = Object.keys(DEPT_AR()).map(function (k) {
      return '<button class="mh-chip' + (S.dept === k ? ' on' : '') + '" data-mh="dept:' + esc(k) + '">' + esc(deptLabel(k)) + '</button>';
    }).join('');
    return head('موظف جديد', 'الاسم والشغل') +
      '<div class="mh-body">' +
        '<label class="mh-lb">اسمه</label>' +
        '<input class="mh-in" id="mh-name" data-mh="f:name" value="' + esc(S.name) + '" placeholder="مثال: ياسمين فؤاد" autocomplete="off">' +
        '<label class="mh-lb">وظيفته</label>' +
        '<div class="mh-chips">' + roleChips + '</div>' +
        '<label class="mh-lb">قسمه</label>' +
        '<div class="mh-chips">' + depts + '</div>' +
        '<label class="mh-lb">رجل ولا ست</label>' +
        '<div class="mh-two">' +
          '<button class="mh-pick' + (S.gender === 'm' ? ' on' : '') + '" data-mh="g:m">رجل</button>' +
          '<button class="mh-pick' + (S.gender === 'f' ? ' on' : '') + '" data-mh="g:f">ست</button>' +
        '</div>' +
        '<p class="mh-hint">القسم هو اللي بيحدد مكانه في المكتب. الوظيفة هي اللي بتظهر على لوحة اسمه وبتحدد شكل قميصه.</p>' +
      '</div>' +
      '<div class="mh-foot"><button class="mh-go" data-mh="next">التالي</button></div>';
  }

  function step2() {
    var face = S.photo
      ? '<img src="' + S.photo + '" alt="">'
      : '<span class="mh-ini">' + esc((S.name || '؟').trim().charAt(0)) + '</span>';
    return head('شكله', 'الصورة والنبذة') +
      '<div class="mh-body">' +
        '<div class="mh-photo">' +
          '<div class="mh-face' + (S.photo ? ' has' : '') + '">' + face + '</div>' +
          '<div class="mh-photo-btns">' +
            '<button class="mh-soft" data-mh="pickphoto">' + (S.photo ? 'غيّر الصورة' : 'صورة من الجهاز') + '</button>' +
            (S.photo ? '<button class="mh-soft danger" data-mh="nophoto">امسحها</button>' : '') +
          '</div>' +
          '<input type="file" id="mh-file" accept="image/*" class="mh-hide">' +
        '</div>' +
        '<p class="mh-hint">الصورة هي وشه في المكتب: على كارت الموظف، في الشات، وعلى شخصيته. من غير صورة بياخد وش افتراضي من نفس دفعة الشخصيات.</p>' +
        '<label class="mh-lb">نبذة عنه <span>اختياري</span></label>' +
        '<textarea class="mh-in mh-ta" id="mh-bio" data-mh="f:bio" rows="3" placeholder="مثال: 6 سنين تصميم براندات مطاعم، بيمشي شغل الفيديو كمان">' + esc(S.bio) + '</textarea>' +
        '<label class="mh-lb">تليفونه <span>اختياري</span></label>' +
        '<input class="mh-in" id="mh-phone" data-mh="f:phone" value="' + esc(S.phone) + '" placeholder="01xxxxxxxxx" inputmode="tel" autocomplete="off">' +
        '<p class="mh-hint">التليفون بيربط رقمه بالصلاحيات وبالرسايل اللي تطلع منه. لو مش عارفه دلوقتي سيبه فاضي.</p>' +
      '</div>' +
      '<div class="mh-foot"><button class="mh-back" data-mh="back">رجوع</button><button class="mh-go" data-mh="next">التالي</button></div>';
  }

  function step3() {
    var face = S.photo
      ? '<img src="' + S.photo + '" alt="">'
      : '<span class="mh-ini">' + esc((S.name || '؟').trim().charAt(0)) + '</span>';
    var desk = previewSeat();
    S.desk = desk;
    return head('مراجعة', 'شوفه قبل ما يدخل المكتب') +
      '<div class="mh-body">' +
        '<div class="mh-card">' +
          '<div class="mh-face sm' + (S.photo ? ' has' : '') + '">' + face + '</div>' +
          '<div class="mh-who"><b>' + esc(S.name) + '</b>' +
            '<i>' + esc(roleFull(S.role)) + (S.dept ? ' · ' + esc(deptLabel(S.dept)) : '') + '</i>' +
            (S.bio ? '<p>' + esc(S.bio) + '</p>' : '') +
          '</div>' +
        '</div>' +
        '<div class="mh-rows">' +
          '<div class="mh-row"><b>مكانه</b><span>' + (desk ? 'كرسي فاضي في ' + esc(deptLabel(S.dept) || 'المكتب') : 'كل الكراسي مشغولة دلوقتي — هيبدأ على الاستقبال أو البوفيه، وأول ما كرسي يفضى بيقعد عليه') + '</span></div>' +
          '<div class="mh-row"><b>الصلاحيات</b><span>مقفولة كلها في الأول. تفتحها له من شاشته وقت ما تحتاجه</span></div>' +
          '<div class="mh-row"><b>الشغل</b><span>يستلم تاسكات من أول لحظة، وكل شغله بيتحسب على اسمه</span></div>' +
        '</div>' +
        (S.err ? '<div class="mh-err">' + esc(S.err) + '</div>' : '') +
      '</div>' +
      '<div class="mh-foot"><button class="mh-back" data-mh="back">رجوع</button>' +
        '<button class="mh-go' + (S.busy ? ' busy' : '') + '" data-mh="create">' + (S.busy ? 'بيدخل المكتب…' : 'وظّفه في المكتب') + '</button></div>';
  }

  function doneView() {
    var p = S.made || {};
    var face = p.portrait ? '<img src="' + p.portrait + '" alt="">' : '<span class="mh-ini">' + esc((p.name || '؟').charAt(0)) + '</span>';
    return head('بقى في المكتب', 'من أول لحظة') +
      '<div class="mh-body mh-done">' +
        '<div class="mh-ok">✓</div>' +
        '<div class="mh-card">' +
          '<div class="mh-face sm' + (p.portrait ? ' has' : '') + '">' + face + '</div>' +
          '<div class="mh-who"><b>' + esc(p.name) + '</b>' +
            '<i>' + esc(roleFull(p.role) + (p.dept ? ' · ' + deptLabel(p.dept) : '')) + '</i>' +
            /* one plain sentence, and it says where he is. The old third line read «مكان يفضل فيه محفوظ في
               الفريق» — a sentence you have to solve, about the one thing the screen exists to answer. */
            '<p>' + (p.where === 'desk' ? 'قاعد على مكتبه في المكتب.'
                    : p.where === 'station' ? 'واقف في الاستقبال — أول ما مكتب يفضى هيقعد عليه.'
                    : 'اتحفظ في الفريق، ومكانه في المكتب هيتحدد لوحده.') + '</p>' +
          '</div>' +
        '</div>' +
        '<p class="mh-hint">دلوقتي تقدر تفتحه من الفريق، تبعتله شغل من الشات، وتظبط صلاحياته من تاب الصلاحيات.</p>' +
        acctBox() +
      '</div>' +
      '<div class="mh-foot"><button class="mh-back" data-mh="again">ضيف كمان واحد</button><button class="mh-go" data-mh="show">شوفه في المكتب</button></div>';
  }

  /* ---- the second half of «ضيف موظف»: the account ------------------------
     The hire wrote the person and stopped at «بقى في المكتب». He was in the office and had no way in — no
     login, no chat, no tasks — and the screen that gives him one lives somewhere else entirely. So the same
     card now finishes the job: a username here, the app's own invite function behind it, and the link he
     sends on WhatsApp. The invite is the SAME door the app uses (super-worker, action:'invite'), so there is
     still one way to create an account, not two. Nothing about the account is written by this file. */
  function acctBox() {
    var a = S.acct || {};
    if (a.link) {
      return '<div class="mh-acct">' +
        '<b class="mh-acct-t">حسابه جاهز — ابعتله اللينك</b>' +
        '<div class="mh-acct-s">اللينك بيشتغل مرة واحدة وبينتهي بعد ساعة. هو اللي يكتب كلمة السر، ومحدش يشوفها.</div>' +
        '<textarea id="mh-acct-link" readonly rows="3" class="mh-in mh-ta" style="direction:ltr;text-align:left">' + esc(a.link) + '</textarea>' +
        '<button class="mh-soft" data-mh="copylink">انسخ اللينك</button>' +
        '</div>';
    }
    return '<div class="mh-acct">' +
      '<b class="mh-acct-t">ناقص حساب واحد</b>' +
      '<div class="mh-acct-s">من غير حساب، ' + esc((S.made && S.made.name) || 'الموظف') + ' مش هيقدر يدخل ولا يشوف شغله. ' +
        'اكتب اسم مستخدم بالإنجليزي وأنا أعمل الدعوة — أو سيبها لبعدين، وهيظهر في الفريق بعلامة «مالوش حساب».</div>' +
      '<div class="mh-acct-row">' +
        '<input class="mh-in" id="mh-acct-user" value="' + esc(a.user || '') + '" placeholder="yasmin" ' +
          'autocomplete="off" style="direction:ltr;text-align:left">' +
        '<button class="mh-go' + (a.busy ? ' busy' : '') + '" data-mh="makeacct">' + (a.busy ? 'بيعمل…' : 'اعمل حسابه') + '</button>' +
      '</div>' +
      (a.err ? '<div class="mh-acct-e">' + esc(a.err) + '</div>' : '') +
      '</div>';
  }

  async function makeAccount() {
    var app = A(), SB = app.SB, a = S.acct;
    var el = root.querySelector('#mh-acct-user');
    var un = String((el && el.value) || '').trim().toLowerCase();
    a.user = un; a.err = '';
    if (!/^[a-z0-9._-]{3,32}$/.test(un)) { a.err = 'اسم المستخدم بحروف إنجليزي وأرقام، من 3 لـ 32 حرف.'; paint(); return; }
    if (!SB || !S.made) { a.err = 'مفيش اتصال بالسيرفر.'; paint(); return; }
    a.busy = true; paint();
    try {
      var s = await SB.auth.getSession();
      var tok = s && s.session && s.session.access_token;
      if (!tok) { a.busy = false; a.err = 'الجلسة انتهت — سجّل دخول تاني.'; paint(); return; }
      var base = String(SB.supabaseUrl || '').replace(/\/+$/, '');
      var res = await fetch(base + '/functions/v1/super-worker', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invite', person_id: S.made.id, username: un })
      });
      var j = await res.json().catch(function () { return {}; });
      a.busy = false;
      if (!res.ok || !j.link) { a.err = j.error || 'مش قادر أعمل الحساب دلوقتي.'; paint(); return; }
      a.link = j.link; paint();
    } catch (e) { a.busy = false; a.err = 'حصلت مشكلة في الاتصال.'; paint(); }
  }

  function paint() {
    if (!root) return;
    var html;
    if (S.made) html = doneView();
    else if (S.step === 1) html = step1();
    else if (S.step === 2) html = step2();
    else html = step3();
    root.innerHTML = '<div class="mh-scrim" data-mh="close"></div><div class="mh-sheet">' + html + '</div>';
    var n = root.querySelector('#mh-name'); if (n && !S.made) { try { n.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ---- open / close ------------------------------------------------------ */
  function open() {
    reset();
    if (!root) {
      root = document.createElement('div');
      root.id = 'mh-root';
      document.body.appendChild(root);
      root.addEventListener('click', onClick);
      root.addEventListener('input', onInput);
      root.addEventListener('change', onChange);
    }
    root.classList.add('open');
    try { document.body.classList.add('mh-open'); } catch (e) {}
    paint();
  }
  function close() {
    if (root) root.classList.remove('open');
    try { document.body.classList.remove('mh-open'); } catch (e) {}
  }

  function onInput(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    var f = el.getAttribute('data-mh');
    if (!f || f.indexOf('f:') !== 0) return;
    S[f.slice(2)] = el.value;
  }
  function onChange(e) {
    var el = e.target;
    if (!el || el.id !== 'mh-file') return;
    var file = el.files && el.files[0];
    if (!file) return;
    shrink(file, function (dataUrl) {
      if (!dataUrl) { S.err = 'الصورة مش مقروءة — جرّب صورة تانية'; paint(); return; }
      S.photo = dataUrl; S.err = ''; paint();
    });
  }

  /* a portrait is read at card size: 360px square, jpeg. The record travels on
     every sync, so a 4MB camera photo is not what goes into the row. */
  function shrink(file, cb) {
    try {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          try {
            var SZ = 360, cv = document.createElement('canvas');
            cv.width = SZ; cv.height = SZ;
            var ctx = cv.getContext('2d');
            var s = Math.min(img.width, img.height);
            var sx = (img.width - s) / 2, sy = (img.height - s) / 2 * 0.85; /* bias up: faces sit high */
            ctx.drawImage(img, sx, sy, s, s, 0, 0, SZ, SZ);
            cb(cv.toDataURL('image/jpeg', 0.82));
          } catch (e) { cb(''); }
        };
        img.onerror = function () { cb(''); };
        img.src = fr.result;
      };
      fr.onerror = function () { cb(''); };
      fr.readAsDataURL(file);
    } catch (e) { cb(''); }
  }

  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-mh]') : null;
    if (!t) return;
    var act = t.getAttribute('data-mh');
    if (act === 'close') { close(); return; }
    if (S.busy) return;
    if (act === 'role:' || act.indexOf('role:') === 0) { S.role = act.slice(5); S.err = ''; paint(); return; }
    if (act.indexOf('dept:') === 0) { S.dept = act.slice(5); S.err = ''; paint(); return; }
    if (act.indexOf('g:') === 0) { S.gender = act.slice(2); S.err = ''; paint(); return; }
    if (act === 'pickphoto') { var f = root.querySelector('#mh-file'); if (f) f.click(); return; }
    if (act === 'nophoto') { S.photo = ''; paint(); return; }
    if (act === 'back') {
      if (S.made) { reset(); paint(); return; }
      S.step = Math.max(1, S.step - 1); S.err = ''; paint(); return;
    }
    if (act === 'next') {
      var bad = validate();
      if (bad) { S.err = bad; paint(); return; }
      S.step = Math.min(3, S.step + 1); S.err = ''; paint(); return;
    }
    if (act === 'create') { create(); return; }
    if (act === 'makeacct') { makeAccount(); return; }
    if (act === 'copylink') {
      var ta = root.querySelector('#mh-acct-link'); var link = (S.acct && S.acct.link) || '';
      var done = function () { try { app_toast('اتنسخ — ابعتهوله على واتساب'); } catch (e) {} };
      if (navigator.clipboard && link) { navigator.clipboard.writeText(link).then(done, function () { if (ta) { ta.focus(); ta.select(); } }); }
      else if (ta) { ta.focus(); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
      return;
    }
    if (act === 'again') { reset(); paint(); return; }
    if (act === 'show') {
      var id = S.made && S.made.id;
      close();
      try { var dc = document.getElementById('dr-close'); if (dc) dc.click(); } catch (e) {}
      if (id) setTimeout(function () { showInOffice(id); }, 240);
      return;
    }
  }

  function validate() {
    if (S.step === 1) {
      if (!String(S.name || '').trim()) return 'اكتب اسمه الأول';
      if (String(S.name).trim().length < 3) return 'الاسم قصير أوي — اكتب الاسم اللي هيتنادى بيه';
      if (!S.role) return 'اختار وظيفته';
      if (!S.dept) return 'اختار قسمه';
      if (!S.gender) return 'اختار رجل ولا ست';
    }
    return '';
  }

  function errBox(msg) { S.err = msg; S.busy = false; paint(); }

  /* ---- the write --------------------------------------------------------
     One insert, then the app's own loader re-reads the office. Nothing is
     written locally first: if the row does not land, nobody appears and the
     error is shown in words. */
  function create() {
    var app = A();
    var SB = app.SB;
    if (!SB) { errBox('مفيش اتصال بالسيرفر — افتح الصفحة تاني'); return; }
    S.busy = true; S.err = ''; paint();

    var id = rid();
    /* no desk is chosen here. The app's own normalize() seats anyone with no
       desk_id at the first free desk in their department (pickSeatFor), and
       placeAll puts them at reception or the bar when there is no desk left.
       One rule, one owner: the app decides where people sit. */
    var row = {
      id: id,
      name: String(S.name || '').trim(),
      kind: 'human',
      role_key: S.role,
      desk_id: null,
      gender: S.gender,
      phone: String(S.phone || '').trim(),
      hair_style: null,
      glasses: false,
      method: [],
      department_id: S.dept || null,
      data: {
        bio: String(S.bio || '').trim(),
        portrait: S.photo || '',
        created_by: (app.CURRENT && app.CURRENT.name) || '',
        created_via: 'mh-hire'
      }
    };

    var done = function (error) {
      if (error && /updated_at/i.test(String(error.message || ''))) {
        row.updated_at = new Date().toISOString();
        SB.from('employees').insert(row).then(function (r2) { finish(r2 && r2.error); }, function (e) { finish(e); });
        return;
      }
      finish(error);
    };

    try {
      var q = SB.from('employees').insert(row);
      if (q && typeof q.then === 'function') q.then(function (r) { done(r && r.error); }, function (e) { done(e); });
      else done(q && q.error);
    } catch (e) { done(e); }

    function finish(error) {
      if (error) {
        errBox('مش قادر أحفظه — ' + String(error.message || error).slice(0, 140));
        return;
      }
      var after = function () {
        S.busy = false;
        var where = 'none';
        try {
          var c = (app.charObjects || {})[id];
          if (c && c.deskId) where = 'desk';
          else if (c) where = 'station';
        } catch (e) {}
        S.made = { id: id, name: row.name, role: row.role_key, dept: row.department_id, portrait: row.data.portrait, where: where };
        try { var dr = document.getElementById('drawer'); if (dr && dr.classList.contains('open') && app.openDrawer) app.openDrawer(); } catch (e) {}
        S.step = 3;
        paint();
      };
      var p1 = null;
      try { p1 = app.loadAll ? app.loadAll() : null; } catch (e) {}
      if (p1 && typeof p1.then === 'function') {
        p1.then(function () { try { app.placeAll && app.placeAll(); } catch (e) {} after(); },
                function () { try { app.placeAll && app.placeAll(); } catch (e) {} after(); });
      } else { try { app.placeAll && app.placeAll(); } catch (e) {} after(); }
    }
  }

  /* ---- put the camera on the new person ---------------------------------- */
  function showInOffice(id) {
    var app = A();
    try {
      var c = app.charObjects && app.charObjects[id];
      if (c && c.group && app.jump) {
        var g = c.group;
        /* world position without needing THREE in this scope: the group's own vector,
           plus the parent's if the group sits under one */
        var v = g.position.clone();
        if (g.parent && g.parent.getWorldPosition && g.parent.position) {
          var pv = g.parent.position.clone(); g.parent.getWorldPosition(pv); v.add(pv);
        }
        /* the camera goes on the side the person faces: their own yaw, not the last
           camera angle, so «شوفه» shows a face and not a back */
        var th = (typeof g.rotation.y === 'number') ? g.rotation.y + Math.PI : ((app.camState && app.camState.theta) || 0);
        app.jump(v.x, 1.15, v.z, 3.4, th, 0.98);
      }
    } catch (e) {}
    try { if (app.toast) app.toast('بقى في المكتب'); } catch (e) {}
  }

  /* ---- the door: a row at the top of الموظفين ---------------------------- */
  function injectTeamButton() {
    var body = document.getElementById('dr-body');
    var title = document.getElementById('dr-title');
    var drawer = document.getElementById('drawer');
    if (!body || !title || !drawer) return;
    if (!drawer.classList.contains('open')) return;
    if (String(title.textContent || '').trim() !== 'الموظفين') return;
    if (body.querySelector('[data-mh="open"]')) return;
    var b = document.createElement('button');
    b.className = 'mh-door';
    b.setAttribute('data-mh', 'open');
    b.innerHTML = '<span>＋</span> ضيف موظف جديد <i>اسمه وشغله وشكله، ويقعد في مكتبه</i>';
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); open(); });
    body.insertBefore(b, body.firstChild);
  }

  function watch() {
    var body = document.getElementById('dr-body');
    if (!body || !window.MutationObserver) return;
    var t = null;
    new MutationObserver(function () {
      clearTimeout(t);
      t = setTimeout(injectTeamButton, 30);
    }).observe(body, { childList: true });
    var drawer = document.getElementById('drawer');
    if (drawer) new MutationObserver(function () { setTimeout(injectTeamButton, 60); }).observe(drawer, { attributes: true, attributeFilter: ['class'] });
  }

  window.MajaalHire = { open: open, close: close, get state() { return S; }, version: 'mh1' };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();
