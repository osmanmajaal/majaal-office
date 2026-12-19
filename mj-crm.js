/* ==========================================================================
   MJ_CRM — كارت العميل وسجل التعاملات
   --------------------------------------------------------------------------
   ملف مستقل. مش بيلمس باندل المكتب، ومش بيستخدم أي مكتبة.
   بيستخدم نفس عميل Supabase اللي المكتب مفتوح بيه (SB)، ولو مش لاقيه بيعمل
   عميل من الجلسة المحفوظة. ونفس كلاسات التصميم: .card .sec .empty .btn .chip

   التوصيل في الباندل (٥ سطور، مش أكتر):
     1) في MENU، جوه «العمل والشغل»:
        { k:'crm', l:'CRM', s:'سجل كل عميل: مكالمات، مواعيد، والخطوة الجاية', go:'section', ic:'◎' },
     2) في MENU_TITLE:  crm:'الـCRM',
     3) في renderDrawer:
        else if (drTab === 'crm'){ b.innerHTML = (window.MJ_CRM ? MJ_CRM.render() : ''); if (window.MJ_CRM){ MJ_CRM.mount(b); MJ_CRM.ensure(); } }
     4) في أول drawerUp:
        if (drTab === 'crm' && window.MJ_CRM && MJ_CRM.back()) return true;
     5) في index.html قبل app-409b1df8.js:
        <script defer src="mj-crm.js?v=BUILD"></script>
   ========================================================================== */
(function () {
  'use strict';

  var URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';
  var DAY = 86400000;

  /* ---------- أدوات صغيرة ---------- */
  function db() {
    try { if (typeof SB !== 'undefined' && SB && SB.from) return SB; } catch (e) {}
    if (!window.__mjCrmClient) {
      if (typeof supabase === 'undefined' || !supabase.createClient) throw new Error('supabase مش محمّل');
      window.__mjCrmClient = supabase.createClient(URL, KEY);
    }
    return window.__mjCrmClient;
  }
  function esc(v) {
    if (typeof window.esc === 'function') { try { return window.esc(v); } catch (e) {} }
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money() { try { return !!(window.capOn && capOn('money')); } catch (e) { return false; } }
  function ts(v) { var t = Date.parse(v || ''); return isNaN(t) ? null : t; }
  function fmtDay(v) {
    var t = ts(v); if (t == null) return '';
    var d = new Date(t);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function fmtFull(v) {
    var t = ts(v); if (t == null) return '';
    var d = new Date(t);
    return fmtDay(v) + ' · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function rel(v) {
    var t = ts(v); if (t == null) return 'مفيش';
    var n = Math.floor((Date.now() - t) / DAY);
    if (n <= 0) return 'النهاردة';
    if (n === 1) return 'امبارح';
    if (n < 30) return 'من ' + n + ' يوم';
    if (n < 365) return 'من ' + Math.floor(n / 30) + ' شهر';
    return fmtDay(v);
  }
  function inDays(v) {
    var t = ts(v); if (t == null) return '';
    var n = Math.round((t - Date.now()) / DAY);
    if (n < 0) return 'فات';
    if (n === 0) return 'النهاردة';
    if (n === 1) return 'بكرة';
    return 'بعد ' + n + ' يوم';
  }
  function egp(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ج'; }

  var KIND = {
    call: { ic: '☎', ar: 'مكالمة' },
    meeting: { ic: '⚑', ar: 'اجتماع' },
    whatsapp: { ic: '✆', ar: 'واتساب' },
    email: { ic: '✉', ar: 'إيميل' },
    visit: { ic: '⌂', ar: 'زيارة' },
    note: { ic: '✎', ar: 'ملاحظة' },
    quote: { ic: '⌘', ar: 'عرض سعر' },
    contract: { ic: '§', ar: 'تعاقد' },
    payment: { ic: '▤', ar: 'دفعة' },
    renewal: { ic: '↻', ar: 'تجديد' }
  };
  var OUT = { done: 'تم', no_answer: 'مردش', interested: 'مهتم', not_now: 'مش دلوقتي', rescheduled: 'اتأجل' };

  var S = {
    at: 0, loading: false, err: '', open: '', form: '', busy: false, msg: '',
    clients: [], acts: [], contacts: [], pipe: [], inv: []
  };

  /* ---------- القراءة ---------- */
  function load(force) {
    if (S.loading) return Promise.resolve(false);
    if (S.at && !force) return Promise.resolve(true);
    S.loading = true; S.err = '';
    var c;
    try { c = db(); } catch (e) { S.loading = false; S.err = (e && e.message) || ''; return Promise.resolve(false); }
    return Promise.all([
      c.from('clients').select('id,name,status,fee').order('name'),
      c.from('crm_activities').select('*').order('at', { ascending: false }).limit(300),
      c.from('client_contacts').select('*'),
      c.from('v_pipeline').select('*')
    ]).then(function (res) {
      var cl = res[0], ac = res[1], co = res[2], pi = res[3];
      if (cl && cl.error) { S.err = cl.error.message || 'مش قادر أقرا العملاء'; S.loading = false; return false; }
      S.clients = (cl && cl.data) || [];
      S.acts = (ac && !ac.error && ac.data) || [];
      S.contacts = (co && !co.error && co.data) || [];
      S.pipe = (pi && !pi.error && pi.data) || [];
      S.at = Date.now();
      if (!money()) { S.inv = []; S.loading = false; return true; }
      return c.from('v_invoice_aging').select('client_id,rest,bucket,status').then(function (iv) {
        S.inv = (iv && !iv.error && iv.data) || [];
        S.loading = false; return true;
      }, function () { S.inv = []; S.loading = false; return true; });
    }, function (e) {
      S.err = (e && e.message) || 'مش قادر أقرا'; S.loading = false; return false;
    });
  }

  function actsOf(id) { return S.acts.filter(function (a) { return a.client_id === id; }); }
  function contactsOf(id) { return S.contacts.filter(function (x) { return x.client_id === id; }); }
  function clientOf(id) { return S.clients.filter(function (c) { return c.id === id; })[0] || null; }
  function dueOf(id) { return S.inv.filter(function (i) { return i.client_id === id; }).reduce(function (n, i) { return n + Number(i.rest || 0); }, 0); }
  function nextOf(id) {
    var now = Date.now();
    return actsOf(id).filter(function (a) { return a.next_at && ts(a.next_at) >= now - DAY; })
      .sort(function (a, b) { return ts(a.next_at) - ts(b.next_at); })[0] || null;
  }
  function lastOf(id) { return actsOf(id)[0] || null; }

  /* ---------- الرسم ---------- */
  function empty(t, s) { return '<div class="empty"><b>' + esc(t) + '</b>' + esc(s || '') + '</div>'; }
  function backRow(label) {
    return '<button data-crm="back" style="display:flex;align-items:center;gap:6px;background:none;border:0;color:#93a8c2;font:inherit;font-size:12.5px;padding:4px 2px 10px;cursor:pointer">‹ ' + esc(label) + '</button>';
  }
  function secRow(b, s) { return '<div class="sec"><b>' + esc(b) + '</b><span>' + esc(s || '') + '</span></div>'; }

  function render() {
    if (S.err) return empty('مش قادر أفتح الـCRM', S.err);
    if (!S.at) return empty('بجهّز الـCRM…', 'بقرا العملاء وسجل التعاملات.');
    return S.open ? clientView(S.open) : listView();
  }

  function listView() {
    var h = '';
    var totalLeads = S.pipe.reduce(function (n, r) { return n + Number(r.leads || 0); }, 0);
    var expected = S.pipe.reduce(function (n, r) { return n + Number(r.expected_monthly || 0); }, 0);
    if (totalLeads) {
      h += '<div class="card" style="margin:0 0 10px">' +
        '<div style="font-size:11.5px;color:#93a8c2">خط الأنابيب</div>' +
        '<div style="font-size:26px;font-weight:800;line-height:1.2">' + totalLeads.toLocaleString('en-US') + ' ليد</div>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:4px">' +
        S.pipe.map(function (r) { return esc(r.stage) + ' ' + Number(r.leads || 0).toLocaleString('en-US'); }).join(' · ') +
        (expected ? ' · متوقع ' + egp(expected) + '/شهر' : '') + '</div></div>';
    }

    /* المواعيد الجاية */
    var now = Date.now();
    var next = S.acts.filter(function (a) { return a.next_at && ts(a.next_at) >= now - DAY; })
      .sort(function (a, b) { return ts(a.next_at) - ts(b.next_at); }).slice(0, 5);
    if (next.length) {
      h += secRow('المواعيد الجاية', next.length + '');
      h += next.map(function (a) {
        var c = clientOf(a.client_id);
        return '<div class="card" data-crm="open" data-id="' + esc(a.client_id) + '" style="margin:0 0 8px;cursor:pointer">' +
          '<div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:13px">' + esc((c && c.name) || a.client_id) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(a.next_step || a.summary || '') + '</div></div>' +
          '<div style="text-align:left"><b style="font-size:12px;color:#e6b64c">' + esc(inDays(a.next_at)) + '</b>' +
          '<div style="font-size:10.5px;color:#93a8c2">' + esc(fmtDay(a.next_at)) + '</div></div></div></div>';
      }).join('');
    }

    /* العملاء */
    if (!S.clients.length) return h + empty('مفيش عملاء لسه', 'أول ما يبقى فيه عميل، سجله هيبدأ هنا.');
    h += secRow(S.clients.length + ' عميل', 'آخر تواصل · الميعاد الجاي');
    h += S.clients.map(function (c) {
      var last = lastOf(c.id), nx = nextOf(c.id), due = money() ? dueOf(c.id) : 0;
      return '<div class="card" data-crm="open" data-id="' + esc(c.id) + '" style="margin:0 0 8px;cursor:pointer">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:13.5px">' + esc(c.name) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' +
        (last ? 'آخر تواصل ' + esc(rel(last.at)) : 'مفيش تواصل مسجل') +
        (due > 0 ? ' · متأخر ' + egp(due) : '') + '</div></div>' +
        '<div style="text-align:left;font-size:11px">' +
        (nx ? '<b style="color:#e6b64c">' + esc(inDays(nx.next_at)) + '</b>' : '') +
        '</div></div></div>';
    }).join('');
    return h;
  }

  function clientView(id) {
    var c = clientOf(id);
    if (!c) return backRow('كل العملاء') + empty('العميل مش موجود', 'جرّب تحديث القائمة.');
    var acts = actsOf(id), cons = contactsOf(id), nx = nextOf(id);
    var h = backRow('كل العملاء');

    /* الرأس */
    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="display:flex;align-items:center;gap:10px">' +
      '<div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(150deg,#e6b64c,#c9932c);color:#0b1f3a;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px">' +
      esc(String(c.name || '?').trim().charAt(0)) + '</div>' +
      '<div style="flex:1;min-width:0"><b style="font-size:14.5px">' + esc(c.name) + '</b>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(c.status || '') +
      (money() && Number(c.fee || 0) > 0 ? ' · إدارة ' + egp(c.fee) + '/شهر' : '') + '</div></div></div>' +
      (money() && dueOf(id) > 0 ? '<div style="margin-top:8px;font-size:11.5px;color:#e2564a">متأخرات ' + egp(dueOf(id)) + '</div>' : '') +
      '</div>';

    /* الخطوة الجاية */
    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11px;color:#93a8c2">الخطوة الجاية</div>' +
      (nx ? '<b style="font-size:13px">' + esc(nx.next_step || nx.summary || '') + '</b>' +
        '<div style="font-size:11px;color:#e6b64c;margin-top:2px">' + esc(inDays(nx.next_at)) + ' · ' + esc(fmtDay(nx.next_at)) + '</div>'
        : '<div style="font-size:12.5px;color:#93a8c2">مفيش ميعاد جاي</div>') +
      '<button class="btn" data-crm="form" data-what="act" style="margin-top:10px;width:100%">' +
      (S.form === 'act' ? 'إلغاء' : '＋ سجّل تعامل / حدد ميعاد') + '</button></div>';

    if (S.form === 'act') h += actForm();
    if (S.msg) h += '<div style="margin:0 0 10px;font-size:11.5px;color:#e2564a">' + esc(S.msg) + '</div>';

    /* جهات الاتصال */
    h += secRow('جهات الاتصال', cons.length ? cons.length + '' : '');
    if (cons.length) {
      h += cons.map(function (x) {
        return '<div class="card" style="margin:0 0 6px">' +
          '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;min-width:0">' +
          '<b style="font-size:12.5px">' + esc(x.name) + (x.is_primary ? ' · الأساسي' : '') + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">' + esc(x.role || '') + (x.phone ? ' · ' + esc(x.phone) : '') + '</div>' +
          '</div></div></div>';
      }).join('');
    } else {
      h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش حد مسجل للعميل ده</div>';
    }
    if (S.form === 'contact') {
      h += '<div class="card" style="margin:0 0 10px">' +
        field('text', 'name', 'الاسم') + field('text', 'role', 'دوره (صاحب القرار / مسؤول التسويق)') +
        field('tel', 'phone', 'الموبايل') + field('text', 'email', 'الإيميل') +
        '<button class="btn" data-crm="save-contact" style="width:100%;margin-top:6px">حفظ جهة الاتصال</button></div>';
    } else {
      h += '<button class="btn" data-crm="form" data-what="contact" style="width:100%;margin:0 0 10px">＋ ضيف جهة اتصال</button>';
    }

    /* السجل */
    h += secRow('السجل', acts.length ? acts.length + ' تعامل' : '');
    if (!acts.length) {
      h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش حاجة مسجلة. أول مكالمة تسجلها هنا هي أول سطر في تاريخ العميل.</div>';
    } else {
      h += acts.slice(0, 60).map(function (a) {
        var k = KIND[a.kind] || KIND.note;
        return '<div class="card" style="margin:0 0 6px">' +
          '<div style="display:flex;align-items:center;gap:8px">' +
          '<div style="width:26px;height:26px;border-radius:8px;background:rgba(230,182,76,.14);color:#e6b64c;display:flex;align-items:center;justify-content:center;font-size:13px">' + k.ic + '</div>' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(k.ar) + '</b>' +
          '<div style="font-size:12px;color:#dfe9f6;margin-top:2px">' + esc(a.summary || '') + '</div>' +
          (a.outcome ? '<div style="font-size:10.5px;color:#93a8c2;margin-top:2px">' + esc(OUT[a.outcome] || a.outcome) + '</div>' : '') +
          '</div><div style="font-size:10.5px;color:#93a8c2">' + esc(fmtDay(a.at)) + '</div></div></div>';
      }).join('');
    }
    return h;
  }

  function field(type, key, label) {
    return '<div style="margin-bottom:8px"><div style="font-size:11px;color:#93a8c2;margin-bottom:4px">' + esc(label) + '</div>' +
      '<input data-f="' + key + '" type="' + type + '" style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;color:inherit;font:inherit;box-sizing:border-box"></div>';
  }

  function actForm() {
    var kinds = Object.keys(KIND).slice(0, 6).map(function (k) {
      return '<option value="' + k + '">' + KIND[k].ar + '</option>';
    }).join('');
    var outs = Object.keys(OUT).map(function (k) { return '<option value="' + k + '">' + OUT[k] + '</option>'; }).join('');
    var sel = 'width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;color:inherit;font:inherit;box-sizing:border-box';
    return '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">النوع</div>' +
      '<select data-f="kind" style="' + sel + ';margin-bottom:8px">' + kinds + '</select>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">حصل إيه</div>' +
      '<textarea data-f="summary" rows="3" style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;color:inherit;font:inherit;box-sizing:border-box;margin-bottom:8px"></textarea>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">النتيجة</div>' +
      '<select data-f="outcome" style="' + sel + ';margin-bottom:8px"><option value="">—</option>' + outs + '</select>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">الخطوة الجاية</div>' +
      '<input data-f="next_step" type="text" style="' + sel + ';margin-bottom:8px">' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">ميعادها</div>' +
      '<input data-f="next_at" type="date" style="' + sel + ';margin-bottom:10px">' +
      '<button class="btn" data-crm="save-act" style="width:100%">حفظ</button></div>';
  }

  /* ---------- الكتابة ---------- */
  function val(root, k) {
    var el = root && root.querySelector('[data-f="' + k + '"]');
    return el ? String(el.value || '').trim() : '';
  }

  function saveAct(clientId, root) {
    if (S.busy || !clientId) return;
    var summary = val(root, 'summary');
    if (!summary) { S.msg = 'اكتب حصل إيه الأول'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { client_id: clientId, kind: val(root, 'kind') || 'note', at: new Date().toISOString(), summary: summary };
    var out = val(root, 'outcome'); if (out) row.outcome = out;
    var ns = val(root, 'next_step'); if (ns) row.next_step = ns;
    var nd = val(root, 'next_at'); if (nd) row.next_at = new Date(nd + 'T10:00:00').toISOString();
    try { if (typeof myPersonId === 'function') { var p = myPersonId(); if (p) row.person_id = p; } } catch (e) {}
    db().from('crm_activities').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = '';
      load(true).then(paint);
    }, function (e) {
      S.busy = false; S.msg = 'مش قادر أحفظ: ' + ((e && e.message) || ''); paint();
    });
  }

  function saveContact(clientId, root) {
    if (S.busy || !clientId) return;
    var name = val(root, 'name');
    if (!name) { S.msg = 'اكتب الاسم'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { client_id: clientId, name: name };
    ['role', 'phone', 'email'].forEach(function (k) { var v = val(root, k); if (v) row[k] = v; });
    db().from('client_contacts').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = '';
      load(true).then(paint);
    }, function (e) {
      S.busy = false; S.msg = 'مش قادر أحفظ: ' + ((e && e.message) || ''); paint();
    });
  }

  /* ---------- التوصيل ---------- */
  function body() { return document.getElementById('dr-body'); }

  function paint() {
    /* وضع التجربة بره المكتب: لو فيه حاوية تجربة، هي اللي بتترسم */
    if (window.__mjCrmRoot) { window.__mjCrmRoot.innerHTML = render(); return; }
    if (body() && typeof window.renderDrawer === 'function') { window.renderDrawer(); return; }
    if (window.__mjCrmRoot) { window.__mjCrmRoot.innerHTML = render(); }
  }

  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-crm]') : null;
    if (!b) return;
    var a = b.getAttribute('data-crm');
    var id = b.getAttribute('data-id') || '';
    if (a === 'open') { S.open = id; S.form = ''; S.msg = ''; paint(); return; }
    if (a === 'back') { S.open = ''; S.form = ''; S.msg = ''; paint(); return; }
    if (a === 'form') {
      var what = b.getAttribute('data-what');
      S.form = (S.form === what) ? '' : what; S.msg = ''; paint(); return;
    }
    var root = S.root || body() || document;
    if (a === 'save-act') { saveAct(S.open, root); return; }
    if (a === 'save-contact') { saveContact(S.open, root); return; }
    if (a === 'refresh') { load(true).then(paint); return; }
  }

  window.MJ_CRM = {
    render: render,
    load: load,
    paint: paint,
    back: function () { if (S.open) { S.open = ''; S.form = ''; S.msg = ''; return true; } return false; },
    openClient: function (id) { S.open = id; S.form = ''; S.msg = ''; load(true).then(paint); },
    /* the client on screen, for anything outside this screen that has to know who the work is for —
       the employee router sends it on every message */
    openClientId: function () { return S.open || ''; },
    mount: function (root) {
      if (!root) return;
      S.root = root;
      if (root.__mjCrm) return;
      root.__mjCrm = true;
      root.addEventListener('click', onClick);
    },
    ensure: function () {
      if (S.loading) return;
      if (!S.at) load(true).then(function () { paint(); });
    },
    /* للتجربة بره المكتب */
    __mountTest: function (el) { window.__mjCrmRoot = el; S.root = el; el.addEventListener('click', onClick); return load(true).then(function () { el.innerHTML = render(); }); }
  };
})();
