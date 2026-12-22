/* ==========================================================================
   MJ_FU — خانة المتابعة جوه صفحة الليد
   --------------------------------------------------------------------------
   تلات متابعات ورا أول رسالة (يوم ٢ · يوم ٥ · يوم ٩)، كل واحدة بموعد ونتيجة.
   مفيش متابعة بتتقفل من غير نتيجة.

   مفيش جدول جديد: كل خطوة هي صف في lead_events (الجدول اللي الصفحة بتقرا منه
   أصلًا، وفيه kind='followup' و due_at).
     • خطة  = صف بـ due_at وبـ title «متابعة ١/٢/٣» وبـ body فاضي
     • نتيجة = صف بـ occurred_at = دلوقتي، وبـ body فيه النتيجة، ومن غير due_at
   فالخطة ما بتتلمسش، والنتيجة بتتضاف جنبها — والسجل بيروي الاتنين.

   التوصيل: <script defer src="mj-followup.js?v=BUILD"></script>
   ========================================================================== */
(function () {
  'use strict';

  var URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';
  var DAY = 86400000;
  var STEPS = [2, 5, 9];
  var RESULTS = [
    ['رد', 'رد', '#2fbf71'],
    ['مبيردش', 'مبيردش', '#93a8c2'],
    ['مرفوض', 'مرفوض', '#e2564a'],
    ['اتأكد عليه أكشن', 'اتأكد عليه أكشن', '#e6b64c']
  ];

  function db() {
    try { if (typeof SB !== 'undefined' && SB && SB.from) return SB; } catch (e) {}
    if (!window.__mjFuClient) {
      if (typeof supabase === 'undefined' || !supabase.createClient) throw new Error('supabase مش محمّل');
      window.__mjFuClient = supabase.createClient(URL, KEY);
    }
    return window.__mjFuClient;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function day(ts) {
    var t = typeof ts === 'number' ? ts : Date.parse(String(ts || ''));
    if (!t) return '';
    var d = new Date(t);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function midnight(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function stateOf(dueTs, done) {
    if (done) return { k: 'done', t: 'اتعملت', c: '#2fbf71' };
    if (!dueTs) return { k: 'none', t: 'مش مجدولة', c: '#93a8c2' };
    var today = midnight(Date.now()), due = midnight(dueTs);
    if (due < today) return { k: 'late', t: 'فات معادها ' + Math.round((today - due) / DAY) + ' يوم', c: '#e2564a' };
    if (due === today) return { k: 'today', t: 'مستحقة النهاردة', c: '#e6b64c' };
    return { k: 'open', t: 'بعد ' + Math.round((due - today) / DAY) + ' يوم', c: '#4f8df0' };
  }

  var S = { leadId: '', lead: null, events: null, err: '', busy: false, msg: '', pick: '', note: '', mine: false, at: 0 };

  /* ---------- قراءة ---------- */
  function load(force) {
    if (!S.leadId) return Promise.resolve(false);
    if (S.at && !force) return Promise.resolve(true);
    var c;
    try { c = db(); } catch (e) { S.err = (e && e.message) || ''; return Promise.resolve(false); }
    return Promise.all([
      c.from('lead_events').select('*').eq('lead_id', S.leadId).order('occurred_at', { ascending: false }).limit(200),
      c.from('leads').select('id,name,phone,contacted_at,next_follow_up,contact_outcome,lead_status').eq('id', S.leadId).limit(1)
    ]).then(function (r) {
      if (r[0] && r[0].error) { S.err = r[0].error.message || 'مش قادر أقرا'; return false; }
      S.events = r[0].data || [];
      S.lead = ((r[1] && r[1].data) || [])[0] || S.lead;
      S.at = Date.now(); S.err = '';
      return true;
    }, function (e) { S.err = (e && e.message) || 'مش قادر أقرا'; return false; });
  }

  function plans() {
    return (S.events || []).filter(function (e) {
      return String(e.kind) === 'followup' && e.due_at && /^متابعة/.test(String(e.title || ''));
    }).sort(function (a, b) { return Date.parse(a.due_at) - Date.parse(b.due_at); });
  }
  function outcomes() {
    return (S.events || []).filter(function (e) {
      return String(e.kind) === 'followup' && !e.due_at && String(e.body || '').trim();
    });
  }
  /* نتيجة مربوطة بخطوة: اللي اسمها فيه رقم الخطوة */
  function resultOf(plan) {
    var n = /(\d)/.exec(String(plan.title || ''));
    if (!n) return null;
    var hit = outcomes().filter(function (o) { return String(o.title || '').indexOf('متابعة ' + n[1]) === 0; });
    return hit[0] || null;
  }
  function baseTs() {
    var l = S.lead || {};
    var t = Date.parse(String(l.contacted_at || '')) || 0;
    if (t) return t;
    var first = (S.events || []).filter(function (e) {
      return String(e.kind) === 'whatsapp_out';
    }).map(function (e) { return Date.parse(String(e.occurred_at || '')) || 0; }).filter(Boolean).sort()[0];
    return first || Date.now();
  }

  /* ---------- كتابة ---------- */
  function schedule() {
    if (S.busy || !S.leadId) return;
    var c;
    try { c = db(); } catch (e) { S.msg = (e && e.message) || ''; paint(); return; }
    var base = baseTs();
    var rows = STEPS.map(function (d, i) {
      return { lead_id: S.leadId, kind: 'followup', title: 'متابعة ' + (i + 1),
               body: '', occurred_at: new Date().toISOString(),
               due_at: new Date(base + d * DAY).toISOString() };
    });
    S.busy = true; S.msg = '';
    c.from('lead_events').insert(rows).then(function (r) {
      if (r && r.error) { S.busy = false; S.msg = 'مش قادر أجدول: ' + (r.error.message || ''); paint(); return; }
      /* next_follow_up = أقرب خطوة لسه ما اتعملتش، عشان شارة «النهاردة» في القايمة تشتغل */
      c.from('leads').update({ next_follow_up: rows[0].due_at }).eq('id', S.leadId).then(function () {
        S.busy = false;
        load(true).then(paint);
      }, function () { S.busy = false; load(true).then(paint); });
    }, function (e) { S.busy = false; S.msg = 'مش قادر أجدول: ' + ((e && e.message) || ''); paint(); });
  }

  function saveResult(plan) {
    if (S.busy || !plan) return;
    if (!S.pick) { S.msg = 'اختار النتيجة الأول — مفيش متابعة بتتقفل من غير نتيجة'; paint(); return; }
    var n = /(\d)/.exec(String(plan.title || ''));
    var body = S.pick + (String(S.note || '').trim() ? ' — ' + String(S.note).trim() : '');
    var c;
    try { c = db(); } catch (e) { S.msg = (e && e.message) || ''; paint(); return; }
    S.busy = true; S.msg = '';
    c.from('lead_events').insert({
      lead_id: S.leadId, kind: 'followup',
      title: 'متابعة ' + (n ? n[1] : '') + ' — نتيجة',
      body: body, occurred_at: new Date().toISOString(), due_at: null
    }).then(function (r) {
      if (r && r.error) { S.busy = false; S.msg = 'مش قادر أسجل: ' + (r.error.message || ''); paint(); return; }
      var next = plans().filter(function (p) { return !resultOf(p) && String(p.id) !== String(plan.id); })[0];
      c.from('leads').update({ next_follow_up: next ? next.due_at : null }).eq('id', S.leadId).then(function () {
        S.busy = false; S.pick = ''; S.note = '';
        load(true).then(paint);
      }, function () { S.busy = false; S.pick = ''; S.note = ''; load(true).then(paint); });
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  /* ---------- الرسم ---------- */
  function head() {
    var ps = plans(), done = ps.filter(resultOf).length;
    var late = ps.filter(function (p) { return !resultOf(p) && stateOf(Date.parse(p.due_at), false).k === 'late'; }).length;
    return '<div class="fu-head">' +
      '<div class="fu-hl"><b>المتابعة</b><span>' +
      (ps.length ? done + ' من ' + ps.length + ' اتعملت' : 'مفيش متابعات مجدولة') + '</span></div>' +
      (late ? '<div class="fu-late">' + late + ' فات معادها</div>' : '') +
      '</div>';
  }

  function stepCard(p, i) {
    var r = resultOf(p);
    var st = stateOf(Date.parse(p.due_at), !!r);
    var open = !r && S.pick === String(p.id);
    var h = '<div class="fu-step' + (st.k === 'late' ? ' is-late' : '') + (r ? ' is-done' : '') + '">' +
      '<div class="fu-dot" style="background:' + st.c + '"></div>' +
      '<div class="fu-bd">' +
      '<div class="fu-row"><b>متابعة ' + (i + 1) + ' · يوم ' + STEPS[i] + '</b>' +
      '<i>' + esc(day(p.due_at)) + '</i></div>' +
      '<div class="fu-st" style="color:' + st.c + '">' + esc(st.t) + '</div>' +
      (r ? '<div class="fu-res">' + esc(String(r.body)) + '</div>' : '') +
      (!r ? (open ? picker(p) : '<button class="fu-btn" data-fu="pick" data-id="' + esc(p.id) + '">سجّل النتيجة</button>') : '') +
      '</div></div>';
    return h;
  }

  function picker(p) {
    var h = '<div class="fu-pick">';
    h += RESULTS.map(function (r) {
      var on = S.pick === r[0] && S.note !== '__none__';
      return '<button class="fu-chip" data-fu="res" data-id="' + esc(r[0]) + '"' +
        (S.picked === r[0] ? ' data-on="1"' : '') + ' style="border-color:' + (S.picked === r[0] ? r[2] : 'rgba(255,255,255,.14)') +
        ';color:' + (S.picked === r[0] ? r[2] : '#c9d6e6') + '">' + esc(r[1]) + '</button>';
    }).join('');
    h += '<input class="fu-note" data-fu="note" placeholder="ملاحظة قصيرة (اختياري)" value="' + esc(S.note === '__none__' ? '' : S.note) + '">';
    h += '<div class="fu-row2">' +
      '<button class="fu-btn fu-save" data-fu="save" data-id="' + esc(p.id) + '"' + (S.picked ? '' : ' disabled') + '>حفظ النتيجة</button>' +
      '<button class="fu-btn ghost" data-fu="cancel">إلغاء</button></div>';
    h += '</div>';
    return h;
  }

  function bodyHTML() {
    var h = head();
    if (S.msg) h += '<div class="fu-msg">' + esc(S.msg) + '</div>';
    if (S.err) h += '<div class="fu-msg">' + esc(S.err) + '</div>';
    if (!S.events) return h + '<div class="fu-empty">بجهّز…</div>';
    var ps = plans();
    if (!ps.length) {
      return h + '<div class="fu-empty"><b>مفيش متابعات لسه</b>' +
        'أول رسالة اتبعتت، جدول التلاتة وراها: يوم ٢ · يوم ٥ · يوم ٩.</div>' +
        '<button class="fu-btn fu-wide" data-fu="schedule">جدول ٣ متابعات</button>';
    }
    h += '<div class="fu-list">' + ps.map(stepCard).join('') + '</div>';
    var openLeft = ps.filter(function (p) { return !resultOf(p); }).length;
    if (openLeft) h += '<button class="fu-btn fu-wide ghost" data-fu="schedule">زوّد تلاتة تانيين</button>';
    return h;
  }

  function render() {
    var el = document.getElementById('ls-body');
    if (!el) return;
    el.innerHTML = '<div class="fu-wrap">' + bodyHTML() + '</div>';
    el.setAttribute('data-fu', '1');
  }
  function paint() { if (S.mine) render(); }

  /* ---------- التاب ---------- */
  function addTab() {
    var tabs = document.getElementById('ls-tabs');
    if (!tabs || tabs.querySelector('[data-lstab="fu"]')) return;
    var b = document.createElement('button');
    b.setAttribute('data-lstab', 'fu');
    b.innerHTML = 'المتابعة';
    /* أول تاب من اليمين — عشان يبان من غير سكرول */
    tabs.insertBefore(b, tabs.firstChild);
  }
  function markTab() {
    var tabs = document.querySelectorAll('#ls-tabs button');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', S.mine && tabs[i].getAttribute('data-lstab') === 'fu');
    }
  }

  function onClick(e) {
    var t = e.target;
    var tab = t && t.closest ? t.closest('#ls-tabs button') : null;
    if (tab) {
      var k = tab.getAttribute('data-lstab');
      if (k === 'fu') {
        S.mine = true; markTab(); render(); load().then(paint);
        try { tab.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) {}
      }
      else { S.mine = false; }
      return;
    }
    var b = t && t.closest ? t.closest('[data-fu]') : null;
    if (!b) return;
    var a = b.getAttribute('data-fu');
    if (a === 'schedule') { schedule(); return; }
    if (a === 'pick') { S.pick = b.getAttribute('data-id'); S.picked = ''; paint(); return; }
    if (a === 'cancel') { S.pick = ''; S.picked = ''; paint(); return; }
    if (a === 'res') { S.picked = b.getAttribute('data-id'); paint(); return; }
    if (a === 'save') {
      var id = b.getAttribute('data-id');
      var p = plans().filter(function (x) { return String(x.id) === String(id); })[0];
      S.pick = S.picked; saveResult(p); return;
    }
  }
  function onInput(e) {
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-fu') === 'note') S.note = t.value;
  }

  /* الصفحة بتعيد رسم #ls-body كل ما LS.tab يتغيّر — فلو تابنا مفتوح نرجّعه */
  function watch() {
    var body = document.getElementById('ls-body');
    if (!body || body.__fuWatch) return;
    body.__fuWatch = true;
    new MutationObserver(function () {
      if (S.mine && !body.querySelector('.fu-wrap')) { render(); markTab(); }
    }).observe(body, { childList: true });
  }

  /* معرّف الليد: بنشوفه من استعلامات الصفحة نفسها على lead_events/leads */
  function hookSB() {
    var SBx;
    try { SBx = window.SB; } catch (e) { return; }
    if (!SBx || !SBx.from || SBx.__fuHooked) return;
    var orig = SBx.from.bind(SBx);
    SBx.from = function (table) {
      var b = orig(table);
      if (b && b.eq && (table === 'lead_events' || table === 'leads')) {
        var eq0 = b.eq.bind(b);
        b.eq = function (col, val) {
          if (col === 'lead_id') { if (S.leadId !== String(val)) { S.leadId = String(val); S.at = 0; } }
          if (table === 'leads' && col === 'id') { if (S.leadId !== String(val)) { S.leadId = String(val); S.at = 0; } }
          return eq0(col, val);
        };
      }
      return b;
    };
    SBx.__fuHooked = true;
  }

  function boot() {
    hookSB();
    addTab();
    watch();
    document.addEventListener('click', onClick, true);
    document.addEventListener('input', onInput, true);
    /* التاب ممكن يترسم بعدينا */
    setInterval(function () { addTab(); watch(); hookSB(); if (S.mine) markTab(); }, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.MJ_FU = {
    schedule: schedule,
    load: load,
    state: S,
    /* للتجربة على هارنس محلي */
    __demo: function (lead, events) {
      S.leadId = 'demo'; S.lead = lead; S.events = events; S.at = Date.now(); S.mine = true;
      addTab(); markTab(); render();
    }
  };
})();
