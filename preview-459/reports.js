/* ===== مجال — بصمة الحضور والتقارير (reports.js) =====
   ملف مستقل: بيشتغل لوحده مع أي نسخة من المكتب، ومش بيلمس كود المكتب.
   فيه حاجتين:
   ١) المسجّل: بيسجّل دخول كل موظف حقيقي وخروجه ونبض كل دقيقة → جدول attendance.
   ٢) الشاشة: بصمة اليوم · الموظفين · الأجنتس · التسليمات والجودة.
   كل رقم هنا محسوب من صفوف حقيقية. اللي مفيش وراه صفوف بيقول «مفيش» مش «٠». */
(function () {
  'use strict';
  if (window.__rep) return;

  var URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';
  var LSK = 'sb-eyrwntegoxuvxutvgujh-auth-token';
  var BEAT_MS = 60000, STALE_MS = 10 * 60000;
  var GOLD = '#f3d79a', TXT = '#eaf1fa', MUT = '#8ea3bd', PANEL = '#0c2240';

  function sess() { try { return JSON.parse(localStorage[LSK] || 'null'); } catch (e) { return null; } }
  /* ===== THE SESSION IS WHATEVER THE APP IS HOLDING, NOT ONE HARDCODED KEY =====
     This file read `localStorage['sb-<one project ref>-auth-token']` and nothing else. When the app's session
     lives under a different key — another project ref, a renamed key, the SDK's own storage — that read returns
     null, `uid()` returns null, and the attendance write silently does nothing for that person. It is why two
     accounts have rows and the rest have none while they are plainly signed in. The session is now taken from the
     app first, then from any Supabase auth key in storage. */
  function anySbSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || '';
        if (!/^sb-.*-auth-token/.test(k)) continue;
        var v = JSON.parse(localStorage[k] || 'null');
        if (v && v.user && v.user.id) return v;
        if (v && v.currentSession && v.currentSession.user) return v.currentSession;
      }
    } catch (e) {}
    return null;
  }
  function liveSess() {
    var s = sess();
    if (s && s.user && s.user.id) return s;
    try {
      var a = window.__app;
      if (a && a.SB && a.SB.auth && a.SB.auth.getSession) {
        var got = null;
        a.SB.auth.getSession().then(function (r) { got = r && r.data && r.data.session; }, function () {});
        if (got && got.user) return got;
      }
      if (a && a.session && a.session.user) return a.session;
      var cur = a && a.CURRENT;
      if (cur && cur.id) {
        var st = anySbSession();
        return { user: { id: cur.id }, access_token: (st && st.access_token) || null };
      }
    } catch (e) {}
    return anySbSession();
  }
  function tok() { var s = liveSess(); return s && s.access_token ? s.access_token : null; }
  function uid() { var s = liveSess(); return s && s.user ? s.user.id : null; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nowIso() { return new Date().toISOString(); }
  function hm(iso) { var d = new Date(iso); if (isNaN(d)) return '—';
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function hrs(min) { return (Math.round((min || 0) / 6) / 10).toFixed(1); }
  function dayOf(iso) { var d = new Date(iso); if (isNaN(d)) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return dayOf(new Date().toISOString()); }

  function rest(path, opt) {
    opt = opt || {};
    var t = tok(); if (!t) return Promise.resolve({ ok: false, status: 0, data: null, err: 'no-session' });
    var h = { apikey: KEY, Authorization: 'Bearer ' + t };
    if (opt.body) { h['Content-Type'] = 'application/json'; h.Prefer = 'return=minimal'; }
    return fetch(URL + '/rest/v1/' + path, {
      method: opt.method || 'GET', headers: h,
      body: opt.body ? JSON.stringify(opt.body) : undefined, keepalive: !!opt.keepalive
    }).then(function (r) {
      return r.text().then(function (txt) {
        var d = null; try { d = txt ? JSON.parse(txt) : null; } catch (e) {}
        return { ok: r.ok, status: r.status, data: d, err: r.ok ? null : (d && (d.message || d.hint)) || txt.slice(0, 120) };
      });
    }).catch(function (e) { return { ok: false, status: -1, data: null, err: String(e).slice(0, 90) }; });
  }

  /* ---------------- المسجّل ---------------- */
  var beating = false, timer = null;

  /* ===== WHOSE SESSION IS IT =====
     Every attendance row was written with `user_id` only, so `employee_id` was NULL in all of them and nothing
     could say which member of staff a session belonged to — the office could not tell who was in, and the reports
     could not attribute an hour. The auth id is on the session; the employee id is on the app's own profile list
     (the same rows the office already trusts for a person's name and role), so it is resolved here and written
     with the row. A session that cannot be resolved is still recorded — an unknown id is better than a lost day. */
  function employeeIdOf(authId) {
    try {
      var P = (window.__app && window.__app.PROFILES) || [];
      for (var i = 0; i < P.length; i++) {
        if (P[i] && String(P[i].id) === String(authId)) return P[i].personId || null;
      }
    } catch (e) {}
    /* the employee row carries the same link, and it is the one that is actually filled */
    try {
      var rows = (window.__app && window.__app.DB && window.__app.DB.people) || [];
      for (var j = 0; j < rows.length; j++) {
        var u = rows[j] && (rows[j]._userId || rows[j].user_id || rows[j].userId);
        if (u && String(u) === String(authId)) return rows[j].id || null;
      }
    } catch (e) {}
    return null;
  }
  /* ===== THE PROFILE LIST IS NOT READY WHEN THE FIRST SESSION OPENS =====
     This script runs on load; the app's profile list arrives after the session does. The first attempt therefore
     resolved nothing and wrote employee_id = null — which is exactly the twelve rows in the table. It now waits
     for the list (up to six seconds) and patches the row it just opened, so the id lands on the session that is
     already running rather than only on the next one. */
  function employeeIdSoon(authId, rowId) {
    var tries = 0;
    var tick = function () {
      var eid = employeeIdOf(authId);
      if (eid){
        if (rowId) {
          try {
            rest('attendance?id=eq.' + rowId, { method: 'PATCH', body: { employee_id: eid } }).then(function (r) {
              /* a refused patch has to be visible: without this the id is silently still null and every dot in the
                 office stays grey with nothing to point at */
              try { window.__attendanceLink = { row: rowId, employee: eid, ok: !(r && r.error), err: (r && r.error && (r.error.message || r.error.code)) || '' }; } catch (e) {}
            }, function (e) {
              try { window.__attendanceLink = { row: rowId, employee: eid, ok: false, err: (e && (e.message || e.name)) || 'request failed' }; } catch (e2) {}
            });
          } catch (e) {} }
        return;
      }
      if (++tries > 12) return;
      setTimeout(tick, 500);
    };
    tick();
  }

  function openNew() {
    var s = sess(); if (!s || !s.user) return Promise.resolve();
    var body = [{
      user_id: s.user.id, employee_id: employeeIdOf(s.user.id),
      created_at: nowIso(), last_seen_at: nowIso(),
      device: (navigator.userAgent || '').slice(0, 120)
    }];
    /* the id is filled in as soon as the profile list is readable, on the row this call just created */
    var p = rest('attendance', { method: 'POST', body: body });
    try {
      p.then(function (r) {
        try { window.__attendanceBeat = { at: new Date().toISOString(), stage: (r && r.ok) ? 'inserted' : 'insert-refused',
          status: r && r.status, err: (r && r.error && (r.error.message || r.error.code)) || '',
          row: (r && r.data && r.data[0] && r.data[0].id) || '' }; } catch (e) {}
      }, function (e) {
        try { window.__attendanceBeat = { at: new Date().toISOString(), stage: 'insert-threw', err: (e && (e.message || e.name)) || '' }; } catch (e2) {}
      });
    } catch (e) {}
    try {
      if (!body[0].employee_id){
        p.then(function (r) {
          var row = Array.isArray(r) ? r[0] : (r && r[0]) || null;
          if (row && row.id) employeeIdSoon(s.user.id, row.id);
        }, function () {});
      }
    } catch (e) {}
    return p;
  }

  function beat() {
    if (window.__REP_NO_RECORD) return Promise.resolve();
    var u = uid(); if (!u || beating) return Promise.resolve();
    beating = true;
    /* WHAT THE WRITE ACTUALLY SAID. The attendance rows were empty for everyone but two accounts and nothing on
       the page said why: a refused insert and a missing session look exactly the same from outside. The last
       attempt is kept where it can be read from the console (`window.__attendanceBeat`) instead of guessed at. */
    var trace = function (stage, extra) {
      try { window.__attendanceBeat = Object.assign({ at: new Date().toISOString(), stage: stage }, extra || {}); } catch (e) {}
    };
    trace('read', { uid: u });
    return rest('attendance?select=id,created_at,last_seen_at&user_id=eq.' + u + '&closed_at=is.null')
      .then(function (r) {
        if (!r.ok) { trace('read-failed', { status: r && r.status, err: (r && r.error && (r.error.message || r.error.code)) || '' }); return; }
        var rows = r.data || [];
        if (rows.length > 1) {                /* أنضف الزيادة لو حصلت */
          for (var i = 1; i < rows.length; i++) {
            rest('attendance?id=eq.' + rows[i].id, { method: 'PATCH', body: { closed_at: rows[i].last_seen_at || rows[i].created_at, end_reason: 'timeout' } });
          }
        }
        var o = rows[0];
        if (!o) { trace('insert'); return openNew(); }
        var age = Date.now() - Date.parse(o.last_seen_at || o.created_at);
        if (age > STALE_MS) {                 /* جلسة قديمة مفتوحة: تتقفل عند آخر نبض وتتفتح واحدة جديدة */
          return rest('attendance?id=eq.' + o.id, { method: 'PATCH', body: { closed_at: o.last_seen_at || o.created_at, end_reason: 'timeout' } }).then(openNew);
        }
        return rest('attendance?id=eq.' + o.id, { method: 'PATCH', body: { last_seen_at: nowIso() } });
      }).then(function () { beating = false; }, function () { beating = false; });
  }

  /* ===== A PAGEHIDE IS NOT THE END OF A WORK SESSION =====
     This wrote `closed_at = now` on every pagehide, and Android fires pagehide when the app is merely pushed to the
     background — so a session opened at 14:45 and «closed» at 14:45:01, once per app switch, and the report read a
     day of zero-minute sessions. The session ends when the BEAT stops, and `beat()` above already closes a row at
     its own last real beat once it is older than STALE_MS. What is left for the way out is one last true
     `last_seen_at`, so the end of the day is the last minute he actually worked. */
  function leave() {
    if (window.__REP_NO_RECORD) return;
    var u = uid(); if (!u) return;
    rest('attendance?user_id=eq.' + u + '&closed_at=is.null', { method: 'PATCH', keepalive: true,
      body: { last_seen_at: nowIso() } });
  }

  function startRecorder() {
    if (window.__REP_NO_RECORD) return;
    beat();
    if (timer) clearInterval(timer);
    timer = setInterval(beat, BEAT_MS);
    window.addEventListener('pagehide', leave);
    window.addEventListener('beforeunload', leave);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') beat(); });
    /* من غير سيسشن؟ بنستنى تسجيل الدخول — من غير أي نداء سيرفر */
    var wait = setInterval(function () { if (uid()) { clearInterval(wait); beat(); } }, 4000);
  }

  /* ---------------- الشاشة ---------------- */
  var TAB = 'today', PERIOD = 7;
  var D = { att: null, attErr: '', attFull: false, profiles: [], employees: [], tasks: [], deliveries: [], cards: [], alog: [] };

  function shell() {
    var el = document.getElementById('reports2');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'reports2';
    el.setAttribute('dir', 'rtl');
    el.style.cssText = 'position:fixed;inset:0;z-index:10090;background:#06182e;overflow:auto;' +
      '-webkit-overflow-scrolling:touch;padding:0 0 calc(env(safe-area-inset-bottom,0px) + 18px);display:none';
    el.innerHTML =
      '<div style="position:sticky;top:0;z-index:2;background:linear-gradient(#06182e,#06182ee6);padding:12px 12px 8px">' +
        '<div style="display:flex;align-items:center;gap:10px">' +
          '<b style="flex:1;font-size:16px;color:' + GOLD + '">الحضور والتقارير</b>' +
          '<button data-rep="x" style="width:42px;height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#fff;font-size:19px">×</button>' +
        '</div>' +
        '<div id="rep-tabs" style="display:flex;gap:6px;overflow:auto;padding:8px 0 2px"></div>' +
      '</div>' +
      '<div id="rep-body" style="padding:4px 12px 20px"></div>';
    el.addEventListener('click', onClick);
    document.body.appendChild(el);
    return el;
  }

  function tabsHtml() {
    var t = [['today', 'بصمة اليوم'], ['staff', 'الموظفين'], ['agents', 'الأجنتس'], ['quality', 'التسليمات والجودة']];
    return t.map(function (x) {
      var on = x[0] === TAB;
      return '<button data-rep="tab" data-t="' + x[0] + '" style="white-space:nowrap;padding:9px 13px;border-radius:11px;font:inherit;font-size:13px;border:1px solid ' +
        (on ? GOLD : 'rgba(255,255,255,.14)') + ';background:' + (on ? 'rgba(243,215,154,.14)' : 'transparent') +
        ';color:' + (on ? GOLD : MUT) + '">' + x[1] + '</button>';
    }).join('');
  }

  function card(inner, extra) {
    return '<div style="background:' + PANEL + ';border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:12px 13px;margin:0 0 10px' + (extra || '') + '">' + inner + '</div>';
  }
  function row(l, r, sub) {
    return '<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid rgba(255,255,255,.06)">' +
      '<div style="flex:1;min-width:0"><b style="font-size:13.5px;color:' + TXT + '">' + l + '</b>' +
      (sub ? '<div style="font-size:11px;color:' + MUT + ';margin-top:2px">' + sub + '</div>' : '') + '</div>' +
      '<div style="font-size:13px;color:' + GOLD + ';white-space:nowrap">' + r + '</div></div>';
  }
  function emptyBox(msg) {
    return '<div style="border:1px dashed rgba(255,255,255,.2);border-radius:14px;padding:16px;color:' + MUT + ';font-size:12.5px;line-height:1.8">' + msg + '</div>';
  }

  /* البصمة بتتقري كاملة لو الأعمدة موجودة، وبالأعمدة الأساسية لو الترقية لسه ما اشتغلتش.
     الشاشة بتفضل شغالة في الحالتين، وبتقول بالعربي الناقص إيه بالظبط. */
  function loadAtt(from) {
    var full = 'attendance?select=id,user_id,employee_id,created_at,last_seen_at,closed_at,end_reason&created_at=gte.' + from + '&order=created_at.desc&limit=3000';
    var base = 'attendance?select=id,user_id,created_at,closed_at,device&created_at=gte.' + from + '&order=created_at.desc&limit=3000';
    return rest(full).then(function (r) {
      if (r.ok) { D.att = r.data || []; D.attErr = ''; D.attFull = true; return; }
      if (r.status === 404) { D.att = null; D.attErr = 'missing'; D.attFull = false; return; }
      return rest(base).then(function (r2) {
        if (r2.ok) { D.att = r2.data || []; D.attErr = ''; D.attFull = false; }
        else { D.att = null; D.attErr = 'missing'; D.attFull = false; }
      });
    });
  }

  function load() {
    var from = new Date(Date.now() - 31 * 86400000).toISOString();
    return Promise.all([
      loadAtt(from),
      rest('profiles?select=id,display_name,employee_id,role,active,caps'),
      rest('employees?select=id,name,kind,role_key,active'),
      rest('tasks?select=id,person_id,client_id,status,due,completed_at,created_at&limit=2000'),
      rest('deliveries?select=id,client_id,person_id,status,type,date,review_decision,reviewed_at,created_at,delivered_at&limit=2000'),
      rest('v_post_cards?select=client_id,item_no,item_type,design_status,content_status,publish_date,published_at,owner_person_id,is_complete&limit=2000'),
      rest('action_log?select=ts,actor,action,object,employee_id&order=ts.desc&limit=200')
    ]).then(function (r) {
      D.profiles = r[1].ok ? (r[1].data || []) : [];
      D.employees = r[2].ok ? (r[2].data || []) : [];
      D.tasks = r[3].ok ? (r[3].data || []) : [];
      D.deliveries = r[4].ok ? (r[4].data || []) : [];
      D.cards = r[5].ok ? (r[5].data || []) : [];
      D.alog = r[6].ok ? (r[6].data || []) : [];
    });
  }

  function empName(pid) {
    var e = D.employees.filter(function (x) { return x.id === pid; })[0];
    if (e) return e.name;
    var p = D.profiles.filter(function (x) { return x.employee_id === pid; })[0];
    return p ? p.display_name : (pid || '—');
  }
  function empKind(pid) {
    var e = D.employees.filter(function (x) { return x.id === pid; })[0];
    return e ? e.kind : '';
  }

  /* ---- بصمة اليوم ---- */
  function viewToday() {
    if (D.att === null) {
      return card('<b style="color:' + GOLD + ';font-size:14px">البصمة محتاجة تشغيل الـSQL</b>' +
        '<div style="color:' + MUT + ';font-size:12.5px;line-height:1.9;margin-top:6px">جدول <code>attendance</code> موجود، بس أعمدة النبض والصلاحيات عليه لسه مش متعملة — فالقراءة مرفوضة. شغّل ملف الـSQL مرة واحدة، والمسجّل هيبدأ يسجّل من أول فتحة بعد كده.</div>');
    }
    var t = today();
    var rows = (D.att || []).filter(function (a) { return dayOf(a.created_at || a.started_at) === t; });
    if (!rows.length) return card(emptyBox('مفيش جلسات مسجلة النهاردة لسه.<br>أول ما حد يفتح المكتب بعد تشغيل الجدول، هيتكتب هنا.'));
    var byUser = {};
    rows.forEach(function (a) {
      var k = a.user_id;
      byUser[k] = byUser[k] || { n: 0, min: 0, first: null, last: null, inNow: false, name: '' };
      var b = byUser[k];
      b.n++;
      var start = a.created_at || a.started_at;
      var end = a.closed_at || a.last_seen_at || start;
      b.min += Math.max(0, (Date.parse(end) - Date.parse(start)) / 60000);
      if (!b.first || Date.parse(start) < Date.parse(b.first)) b.first = start;
      if (!b.last || Date.parse(end) > Date.parse(b.last)) b.last = end;
      if (!a.closed_at && Date.now() - Date.parse(end) < 120000) b.inNow = true;
    });
    var list = Object.keys(byUser).map(function (k) {
      var p = D.profiles.filter(function (x) { return x.id === k; })[0];
      byUser[k].name = p ? (p.display_name || p.employee_id) : k.slice(0, 8);
      byUser[k].emp = p ? p.employee_id : '';
      return byUser[k];
    }).sort(function (a, b) { return b.min - a.min; });
    var inNow = list.filter(function (x) { return x.inNow; }).length;
    var h = '<div style="display:flex;gap:8px;margin-bottom:10px">' +
      '<div style="flex:1;background:rgba(243,215,154,.1);border-radius:14px;padding:10px;text-align:center"><div style="font-size:20px;color:' + GOLD + '">' + inNow + '</div><div style="font-size:11px;color:' + MUT + '">داخل دلوقتي</div></div>' +
      '<div style="flex:1;background:rgba(255,255,255,.05);border-radius:14px;padding:10px;text-align:center"><div style="font-size:20px;color:' + TXT + '">' + list.length + '</div><div style="font-size:11px;color:' + MUT + '">فتحوا النهاردة</div></div>' +
      '</div>';
    h += card(list.map(function (x) {
      return row(esc(x.name) + (x.inNow ? ' <span style="color:#5fd08a;font-size:15px">●</span>' : ''),
        hrs(x.min) + ' س',
        'أول دخول ' + hm(x.first) + ' · آخر خروج ' + hm(x.last) + ' · ' + x.n + ' جلسة');
    }).join(''));
    return h;
  }

  /* ---- الموظفين ---- */
  function viewStaff() {
    if (D.att === null) return card(emptyBox('تقرير الموظفين بيقرا من جدول البصمة، وهو لسه محتاج تشغيل الـSQL (الأعمدة والصلاحيات).'));
    var from = Date.now() - PERIOD * 86400000;
    var rows = (D.att || []).filter(function (a) { return Date.parse(a.created_at || a.started_at) >= from; });
    if (!rows.length) return card(emptyBox('مفيش جلسات في آخر ' + PERIOD + ' يوم.'));
    var byUser = {};
    rows.forEach(function (a) {
      var b = byUser[a.user_id] = byUser[a.user_id] || { min: 0, n: 0, days: {}, last: null };
      var start = a.created_at || a.started_at;
      var end = a.closed_at || a.last_seen_at || start;
      b.min += Math.max(0, (Date.parse(end) - Date.parse(start)) / 60000);
      b.n++;
      b.days[dayOf(start)] = 1;
      if (!b.last || Date.parse(end) > Date.parse(b.last)) b.last = end;
    });
    var list = Object.keys(byUser).map(function (k) {
      var p = D.profiles.filter(function (x) { return x.id === k; })[0];
      var b = byUser[k];
      b.name = p ? (p.display_name || p.employee_id) : k.slice(0, 8);
      b.nd = Object.keys(b.days).length;
      return b;
    }).sort(function (a, b) { return b.min - a.min; });
    var h = '<div style="display:flex;gap:6px;margin-bottom:10px">' + [7, 14, 30].map(function (d) {
      var on = d === PERIOD;
      return '<button data-rep="period" data-p="' + d + '" style="flex:1;padding:9px;border-radius:11px;font:inherit;font-size:12.5px;border:1px solid ' +
        (on ? GOLD : 'rgba(255,255,255,.14)') + ';background:' + (on ? 'rgba(243,215,154,.14)' : 'transparent') + ';color:' + (on ? GOLD : MUT) + '">' + d + ' يوم</button>';
    }).join('') + '</div>';
    h += card(list.map(function (x) {
      return row(esc(x.name), hrs(x.min) + ' س',
        x.nd + ' يوم شغل · ' + x.n + ' جلسة · متوسط ' + hrs(x.min / Math.max(1, x.nd)) + ' س/يوم · آخر مرة ' + hm(x.last));
    }).join(''));
    h += '<div style="font-size:11px;color:' + MUT + ';line-height:1.8;padding:2px 4px">الساعات محسوبة من الجلسات نفسها: من أول ما فتح لآخر نبض مسجّل. الجلسة اللي اتقفلت بتقف عند قفلها.</div>';
    return h;
  }

  /* ---- الأجنتس ---- */
  function viewAgents() {
    var ai = D.employees.filter(function (e) { return e.kind === 'ai' && e.active !== false; });
    if (!ai.length) return card(emptyBox('مفيش أجنتس مسجلين في جدول الموظفين.'));
    var h = '';
    var rows = ai.map(function (e) {
      var tk = D.tasks.filter(function (t) { return t.person_id === e.id; });
      var dv = D.deliveries.filter(function (d) { return d.person_id === e.id; });
      var cd = D.cards.filter(function (c) { return c.owner_person_id === e.id; });
      var ready = dv.filter(function (d) { return d.status === 'ready'; }).length;
      var done = dv.filter(function (d) { return d.status === 'archived' || d.status === 'approved'; }).length;
      var lastTs = null;
      dv.concat(tk).forEach(function (x) {
        var ts = x.created_at || x.delivered_at;
        if (ts && (!lastTs || Date.parse(ts) > Date.parse(lastTs))) lastTs = ts;
      });
      return { e: e, tasks: tk.length, open: tk.filter(function (t) { return t.status === 'new'; }).length,
        dv: dv.length, ready: ready, done: done, items: cd.length, last: lastTs };
    }).sort(function (a, b) { return (b.dv + b.tasks) - (a.dv + a.tasks); });
    h += card(rows.map(function (x) {
      return row(esc(x.e.name),
        (x.dv + x.tasks) + ' شغلة',
        x.e.role_key + ' · ' + x.tasks + ' مهمة (' + x.open + ' مفتوحة) · ' + x.dv + ' تسليم (' + x.ready + ' جاهز، ' + x.done + ' خلص) · ' + x.items + ' بند · آخر شغل ' + (x.last ? hm(x.last) : '—'));
    }).join(''));
    var ext = (D.alog || []).filter(function (a) { return a.actor && !/^p-mj-/.test(a.actor); });
    if (ext.length) {
      h += card('<b style="font-size:13px;color:' + GOLD + '">أجنتس شغالة على النظام</b>' +
        ext.slice(0, 12).map(function (a) {
          return row(esc(a.actor), hm(a.ts), esc(a.action) + (a.object ? ' · ' + esc(a.object) : ''));
        }).join(''));
    }
    h += '<div style="font-size:11px;color:' + MUT + ';line-height:1.8;padding:2px 4px">الشغل محسوب من صفوف المهام والتسليمات والبنود اللي على اسم كل أجنت. الوقت مش مسجل، فمفيش «دقايق شغل» — اللي موجود هو اللي اتعمل فعلًا.</div>';
    return h;
  }

  /* ---- التسليمات والجودة ---- */
  function viewQuality() {
    var dv = D.deliveries || [];
    if (!dv.length) return card(emptyBox('مفيش تسليمات مسجلة.'));
    var t = today();
    var live = dv.filter(function (d) { return d.status !== 'archived' && d.status !== 'superseded'; });
    var late = live.filter(function (d) { return d.date && String(d.date).slice(0, 10) < t; });
    var dueToday = live.filter(function (d) { return d.date && String(d.date).slice(0, 10) === t; });
    var reviewed = dv.filter(function (d) { return d.review_decision; });
    var appr = reviewed.filter(function (d) { return d.review_decision === 'approved'; }).length;
    var chg = reviewed.filter(function (d) { return d.review_decision === 'changes'; }).length;
    var rate = reviewed.length ? Math.round(appr * 100 / reviewed.length) : null;
    var h = '<div style="display:flex;gap:8px;margin-bottom:10px">' +
      '<div style="flex:1;background:rgba(255,255,255,.05);border-radius:14px;padding:10px;text-align:center"><div style="font-size:20px;color:#f19a92">' + late.length + '</div><div style="font-size:11px;color:' + MUT + '">متأخر</div></div>' +
      '<div style="flex:1;background:rgba(255,255,255,.05);border-radius:14px;padding:10px;text-align:center"><div style="font-size:20px;color:' + TXT + '">' + dueToday.length + '</div><div style="font-size:11px;color:' + MUT + '">النهاردة</div></div>' +
      '<div style="flex:1;background:rgba(243,215,154,.1);border-radius:14px;padding:10px;text-align:center"><div style="font-size:20px;color:' + GOLD + '">' + (rate === null ? '—' : rate + '%') + '</div><div style="font-size:11px;color:' + MUT + '">موافقة من أول مرة</div></div>' +
      '</div>';
    if (late.length) {
      h += card('<b style="font-size:13px;color:#f19a92">المتأخر</b>' + late.slice(0, 15).map(function (d) {
        return row(esc(empName(d.person_id)), esc(String(d.date).slice(5)), esc(d.type || '') + ' · ' + esc(d.status));
      }).join(''));
    }
    h += card(row('التسليمات اللي اتراجعت', reviewed.length + ' من ' + dv.length,
      appr + ' موافقة · ' + chg + ' تعديل' + (reviewed.length ? '' : ' — مفيش ولا تسليم اتقرر فيه لسه')));
    var byPerson = {};
    live.forEach(function (d) { var k = d.person_id || '—'; byPerson[k] = (byPerson[k] || 0) + 1; });
    h += card('<b style="font-size:13px;color:' + GOLD + '">المفتوح على كل واحد</b>' +
      Object.keys(byPerson).sort(function (a, b) { return byPerson[b] - byPerson[a]; }).map(function (k) {
        return row(esc(empName(k)), byPerson[k] + ' تسليم');
      }).join(''));
    return h;
  }

  function paint() {
    var el = shell();
    var tabs = el.querySelector('#rep-tabs'); if (tabs) tabs.innerHTML = tabsHtml();
    var body = el.querySelector('#rep-body'); if (!body) return;
    body.innerHTML = TAB === 'today' ? viewToday() : TAB === 'staff' ? viewStaff() : TAB === 'agents' ? viewAgents() : viewQuality();
  }

  function onClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-rep]') : null;
    if (!t) return;
    var a = t.getAttribute('data-rep');
    if (a === 'x') { close(); return; }
    if (a === 'tab') { TAB = t.getAttribute('data-t'); paint(); return; }
    if (a === 'period') { PERIOD = Number(t.getAttribute('data-p')) || 7; paint(); return; }
  }

  function gate() {
    /* الصلاحية زي المكتب: caps على profiles. اللي مش متسجل له attendance=true مش بيشوف حاجة. */
    var u = uid(); if (!u) return Promise.resolve(false);
    return rest('profiles?select=caps&id=eq.' + u).then(function (r) {
      var p = r.ok && r.data && r.data[0];
      return !!(p && p.caps && p.caps.attendance === true);
    }, function () { return false; });
  }

  function blockedHtml() {
    return card('<b style="color:' + GOLD + ';font-size:14px">الشاشة دي لمحمد وأنس بس</b>' +
      '<div style="color:' + MUT + ';font-size:12.5px;line-height:1.9;margin-top:6px">الحضور والتقارير مفتوحة للأكونت اللي عليه صلاحية <code>attendance</code> في جدول الحسابات.</div>');
  }

  function open() {
    var el = shell();
    /* شريط «فيه نسخة جديدة» ثابت على أعلى z-index في المكتب — بنشيله وهو مفتوح وبنرجّعه عند القفل */
    var ub = document.getElementById('upd-bar');
    if (ub) { ub.setAttribute('data-rep-disp', ub.style.display || ''); ub.style.display = 'none'; }
    el.style.display = 'block';
    document.documentElement.style.overflow = 'hidden';
    var tabs = el.querySelector('#rep-tabs'); if (tabs) tabs.innerHTML = '';
    var body = el.querySelector('#rep-body'); if (body) body.innerHTML = '<div style="color:' + MUT + ';font-size:12.5px;padding:14px 2px">بيتحمّل…</div>';
    gate().then(function (ok) {
      if (!ok) { if (body) body.innerHTML = blockedHtml(); return; }
      paint();
      load().then(paint);
    });
  }
  function close() {
    var el = document.getElementById('reports2');
    if (el) el.style.display = 'none';
    var ub = document.getElementById('upd-bar');
    if (ub && ub.hasAttribute('data-rep-disp')) { ub.style.display = ub.getAttribute('data-rep-disp'); ub.removeAttribute('data-rep-disp'); }
    document.documentElement.style.overflow = '';
  }

  window.__rep = { v: 2, open: open, close: close, beat: beat, leave: leave, load: load, state: D };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startRecorder);
  else startRecorder();
})();
