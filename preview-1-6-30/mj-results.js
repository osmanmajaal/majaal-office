/* ==========================================================================
   MJ_RESULTS — نتائج العملاء
   --------------------------------------------------------------------------
   بديل صفحة الـCRM. مش سجل مكالمات — ده اللي حصل فعلًا لكل عميل:
   اتخطط كام · اتسلّم كام · اتعتمد كام · اتنشر كام · اتأخر كام ·
   نسبة الاعتماد من أول مرة · متوسط أيام الاعتماد · وفيدباك العميل المختصر.

   كل رقم من `v_post_cards` و`notes` — مفيش حساب في الشاشة.

   التوصيل (٥ سطور):
     1) MENU:  { k:'results', l:'النتائج', s:'اللي اتعمل لكل عميل: اتعتمد، اتنشر، واتأخر', go:'section', ic:'◍' },
     2) MENU_TITLE:  results:'النتائج',
     3) renderDrawer:
        else if (drTab === 'results'){ b.innerHTML = (window.MJ_RESULTS ? MJ_RESULTS.render() : ''); if (window.MJ_RESULTS){ MJ_RESULTS.mount(b); MJ_RESULTS.ensure(); } }
     4) أول drawerUp:  if (drTab === 'results' && window.MJ_RESULTS && MJ_RESULTS.back()) return true;
     5) index.html قبل app-409b1df8.js:  <script defer src="mj-results.js?v=BUILD"></script>
   ========================================================================== */
(function () {
  'use strict';

  var URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';
  var DAY = 86400000;

  function db() {
    try { if (typeof SB !== 'undefined' && SB && SB.from) return SB; } catch (e) {}
    if (!window.__mjResClient) {
      if (typeof supabase === 'undefined' || !supabase.createClient) throw new Error('supabase مش محمّل');
      window.__mjResClient = supabase.createClient(URL, KEY);
    }
    return window.__mjResClient;
  }
  function esc(v) {
    if (typeof window.esc === 'function') { try { return window.esc(v); } catch (e) {} }
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return '\u2066' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }) + '\u2069'; }
  function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) : 0; }
  function day(v) {
    var t = Date.parse(v || ''); if (isNaN(t)) return '';
    var d = new Date(t);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function mon(v) {
    var t = Date.parse(v || ''); if (isNaN(t)) return '';
    var d = new Date(t);
    var names = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return names[d.getMonth()] + ' ' + d.getFullYear();
  }
  function monthKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function todayKey() { return monthKey(new Date()); }

  var S = { at: 0, loading: false, err: '', month: '', open: '', clients: [], cards: [], notes: [] };

  function load(force) {
    if (S.loading) return Promise.resolve(false);
    if (S.at && !force) return Promise.resolve(true);
    S.loading = true; S.err = '';
    if (!S.month) S.month = todayKey();
    var c;
    try { c = db(); } catch (e) { S.loading = false; S.err = (e && e.message) || ''; return Promise.resolve(false); }
    return Promise.all([
      c.from('clients').select('id,name,status'),
      c.from('v_post_cards').select('client_id,item_id,title,item_type,publish_date,design_status,content_status,review_decision,reviewed_at,published_at,is_complete'),
      c.from('notes').select('client_id,target_id,body,state,created_at').order('created_at', { ascending: false }).limit(200)
    ]).then(function (r) {
      var e1 = r[0] && r[0].error;
      if (e1) { S.err = e1.message || 'مش قادر أقرا'; S.loading = false; return false; }
      S.clients = r[0].data || [];
      S.cards = (r[1] && !r[1].error && r[1].data) || [];
      S.notes = (r[2] && !r[2].error && r[2].data) || [];
      S.at = Date.now(); S.loading = false; return true;
    }, function (e) { S.err = (e && e.message) || 'مش قادر أقرا'; S.loading = false; return false; });
  }

  function cardsOf(id, mk) {
    return S.cards.filter(function (x) {
      return x.client_id === id && String(x.publish_date || '').slice(0, 7) === mk;
    });
  }
  function notesOf(id) {
    return S.notes.filter(function (n) { return n.client_id === id; });
  }
  function isApproved(x) { return !!(x.reviewed_at || String(x.review_decision || '') === 'approved'); }
  function isPublished(x) { return !!x.published_at; }
  function isLanded(x) { return !!x.is_complete; }

  function stats(id, mk) {
    var rows = cardsOf(id, mk);
    var planned = rows.length;
    var landed = rows.filter(isLanded).length;
    var approved = rows.filter(isApproved).length;
    var published = rows.filter(isPublished).length;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var late = rows.filter(function (x) {
      var t = Date.parse(x.publish_date || '');
      return !isNaN(t) && t < today.getTime() && !isLanded(x);
    }).length;
    var firstTime = rows.filter(function (x) {
      return isApproved(x) && !(x.design_status === 'changes' || x.content_status === 'changes');
    }).length;
    var days = rows.filter(function (x) { return isApproved(x) && x.publish_date && x.reviewed_at; })
      .map(function (x) { return (Date.parse(x.reviewed_at) - Date.parse(x.publish_date)) / DAY; })
      .filter(function (n) { return isFinite(n) && n >= -1 && n < 60; });
    var avgDays = days.length ? Math.round(days.reduce(function (a, b) { return a + b; }, 0) / days.length) : null;
    var lastPub = rows.map(function (x) { return x.published_at; }).filter(Boolean).sort().pop() || null;
    return { rows: rows, planned: planned, landed: landed, approved: approved, published: published,
             late: late, firstTime: firstTime, avgDays: avgDays, lastPub: lastPub };
  }

  function empty(t, s) { return '<div class="empty"><b>' + esc(t) + '</b>' + esc(s || '') + '</div>'; }
  function secRow(b, s) { return '<div class="sec"><b>' + esc(b) + '</b><span>' + esc(s || '') + '</span></div>'; }

  function monthBar() {
    var d = new Date(S.month + '-01T12:00:00');
    return '<div style="display:flex;align-items:center;gap:8px;margin:0 0 10px">' +
      '<button data-mr="month" data-id="-1" style="border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#93a8c2;border-radius:10px;padding:8px 12px;font:inherit;cursor:pointer">‹</button>' +
      '<div style="flex:1;text-align:center"><b style="font-size:13px">' + esc(mon(S.month + '-01')) + '</b>' +
      (S.month === todayKey() ? '<div style="font-size:10.5px;color:#93a8c2">الشهر الحالي</div>' : '') + '</div>' +
      '<button data-mr="month" data-id="1" style="border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#93a8c2;border-radius:10px;padding:8px 12px;font:inherit;cursor:pointer">›</button>' +
      '</div>';
  }

  function render() {
    if (S.err) return empty('مش قادر أفتح النتائج', S.err);
    if (!S.at) return empty('بجهّز النتائج…', 'بقرا البوستات والاعتمادات.');
    return S.open ? clientView(S.open) : listView();
  }

  function listView() {
    var mk = S.month;
    var h = monthBar();
    var live = S.clients.filter(function (c) { return !c.is_office; });
    if (!live.length) return h + empty('مفيش عملاء لسه', 'أول عميل يتسجل، نتايجه تظهر هنا.');

    var tot = { planned: 0, landed: 0, approved: 0, published: 0, late: 0 };
    live.forEach(function (c) {
      var s = stats(c.id, mk);
      tot.planned += s.planned; tot.landed += s.landed;
      tot.approved += s.approved; tot.published += s.published; tot.late += s.late;
    });

    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">الشهر كله</div>' +
      '<div style="display:flex;gap:12px;margin-top:6px;flex-wrap:wrap">' +
      '<div><div style="font-size:10px;color:#93a8c2">مخطط</div><b style="font-size:15px">' + num(tot.planned) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">اتسلّم</div><b style="font-size:15px">' + num(tot.landed) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">اتعتمد</div><b style="font-size:15px;color:#2fbf71">' + num(tot.approved) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">اتنشر</div><b style="font-size:15px">' + num(tot.published) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">متأخر</div><b style="font-size:15px;color:' + (tot.late ? '#e2564a' : '#93a8c2') + '">' + num(tot.late) + '</b></div>' +
      '</div></div>';

    h += secRow(live.length + ' عميل', 'اتعتمد من المخطط · متأخر');
    h += live.map(function (c) {
      var s = stats(c.id, mk);
      var fb = notesOf(c.id)[0] || null;
      if (!s.planned) {
        return '<div class="card" data-mr="open" data-id="' + esc(c.id) + '" style="margin:0 0 8px;cursor:pointer">' +
          '<b style="font-size:13px">' + esc(c.name) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2;margin-top:2px">مفيش بوستات مخططة في ' + esc(mon(mk + '-01')) + '</div></div>';
      }
      return '<div class="card" data-mr="open" data-id="' + esc(c.id) + '" style="margin:0 0 8px;cursor:pointer">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:13.5px">' + esc(c.name) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' +
        num(s.approved) + ' من ' + num(s.planned) + ' اتعتمد · ' + num(s.published) + ' اتنشر' +
        (s.late ? ' · <span style="color:#e2564a">' + num(s.late) + ' متأخر</span>' : '') + '</div></div>' +
        '<div style="text-align:left"><b style="font-size:14px;color:' + (s.approved === s.planned ? '#2fbf71' : '#e6b64c') + '">' +
        pct(s.approved, s.planned) + '٪</b><div style="font-size:10px;color:#93a8c2">اتعتمد</div></div></div>' +
        (fb ? '<div style="margin-top:6px;font-size:11px;color:#93a8c2;border-top:1px solid rgba(255,255,255,.06);padding-top:6px">💬 ' + esc(String(fb.body || '').slice(0, 90)) + '</div>' : '') +
        '</div>';
    }).join('');
    return h;
  }

  function clientView(id) {
    var c = S.clients.filter(function (x) { return x.id === id; })[0];
    if (!c) return empty('العميل مش موجود', '');
    var mk = S.month;
    var s = stats(id, mk);
    var notes = notesOf(id).slice(0, 5);
    var h = '<button data-mr="back" style="display:flex;align-items:center;gap:6px;background:none;border:0;color:#93a8c2;font:inherit;font-size:12.5px;padding:4px 2px 10px;cursor:pointer">‹ كل العملاء</button>';
    h += '<div class="card" style="margin:0 0 10px">' +
      '<b style="font-size:14.5px">' + esc(c.name) + '</b>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(mon(mk + '-01')) + '</div>' +
      '<div style="display:flex;gap:14px;margin-top:10px;flex-wrap:wrap">' +
      '<div><div style="font-size:10px;color:#93a8c2">مخطط</div><b style="font-size:14px">' + num(s.planned) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">اتسلّم</div><b style="font-size:14px">' + num(s.landed) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">اتعتمد</div><b style="font-size:14px;color:#2fbf71">' + num(s.approved) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">اتنشر</div><b style="font-size:14px">' + num(s.published) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">متأخر</div><b style="font-size:14px;color:' + (s.late ? '#e2564a' : '#93a8c2') + '">' + num(s.late) + '</b></div>' +
      '</div>' +
      '<div style="font-size:11.5px;color:#93a8c2;margin-top:8px">' +
      'اعتماد من أول مرة ' + pct(s.firstTime, s.planned) + '٪' +
      (s.avgDays !== null ? ' · متوسط الاعتماد ' + num(s.avgDays) + ' يوم' : '') +
      (s.lastPub ? ' · آخر نشر ' + esc(day(s.lastPub)) : '') + '</div></div>';

    if (!s.rows.length) return h + '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px">مفيش بوستات مخططة الشهر ده.</div>';

    h += secRow('البوستات', s.rows.length + '');
    h += s.rows.slice().sort(function (a, b) { return String(a.publish_date).localeCompare(String(b.publish_date)); })
      .map(function (x) {
        var ok = isPublished(x) ? 'اتنشر' : isApproved(x) ? 'اتعتمد' : isLanded(x) ? 'اتسلّم' : 'لسه';
        var col = isPublished(x) ? '#2fbf71' : isApproved(x) ? '#4f8df0' : isLanded(x) ? '#e6b64c' : '#93a8c2';
        var late = (function () {
          var t = Date.parse(x.publish_date || ''); var now = new Date(); now.setHours(0, 0, 0, 0);
          return !isNaN(t) && t < now.getTime() && !isLanded(x);
        })();
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(x.title || x.item_type || 'بند') + '</b>' +
          '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(day(x.publish_date)) +
          (late ? ' · <span style="color:#e2564a">متأخر</span>' : '') + '</div></div>' +
          '<b style="font-size:11.5px;color:' + col + '">' + esc(ok) + '</b></div></div>';
      }).join('');

    if (notes.length) {
      h += secRow('فيدباك العميل', notes.length + '');
      h += notes.map(function (n) {
        return '<div class="card" style="margin:0 0 6px">' +
          '<div style="font-size:11px;color:#93a8c2">' + esc(day(n.created_at)) +
          (n.state ? ' · ' + esc(n.state === 'answered' ? 'اترد عليه' : 'مفتوح') : '') + '</div>' +
          '<div style="font-size:12px;margin-top:3px">' + esc(String(n.body || '').slice(0, 220)) + '</div></div>';
      }).join('');
    }
    return h;
  }

  function paint() {
    if (window.__mjResRoot) { window.__mjResRoot.innerHTML = render(); return; }
    if (document.getElementById('dr-body') && typeof window.renderDrawer === 'function') { window.renderDrawer(); return; }
  }

  function shiftMonth(n) {
    var d = new Date(S.month + '-01T12:00:00');
    d.setMonth(d.getMonth() + n);
    S.month = monthKey(d);
    paint();
  }

  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-mr]') : null;
    if (!b) return;
    var a = b.getAttribute('data-mr'), id = b.getAttribute('data-id') || '';
    if (a === 'month') { shiftMonth(Number(id)); return; }
    if (a === 'open') { S.open = id; paint(); return; }
    if (a === 'back') { S.open = ''; paint(); return; }
    if (a === 'refresh') { load(true).then(paint); return; }
  }

  window.MJ_RESULTS = {
    render: render,
    load: load,
    paint: paint,
    back: function () { if (S.open) { S.open = ''; return true; } return false; },
    mount: function (root) {
      if (!root) return;
      S.root = root;
      if (root.__mjRes) return;
      root.__mjRes = true;
      root.addEventListener('click', onClick);
    },
    ensure: function () {
      if (S.loading) return;
      if (!S.at) load(true).then(function () { paint(); });
    },
    __mountTest: function (el) { window.__mjResRoot = el; S.root = el; el.addEventListener('click', onClick); return load(true).then(function () { el.innerHTML = render(); }); }
  };
})();
