/* ==========================================================================
   MJ_MONEY — الحسابات: الإدارة الشهرية، المصروف، والتعاقدات
   --------------------------------------------------------------------------
   ملف مستقل زي mj-crm.js. مش بيلمس الباندل.
   كل رقم على الشاشة جاي من view في الداتابيز — مفيش جمع في الجافاسكريبت.
   الإيراد = الإدارة الشهرية. مفيش أي ربط بين التسليمات والفلوس.

   التوصيل (٥ سطور):
     1) في MENU جوه «التقارير»:  { k:'money', l:'الحسابات', s:'الإدارة الشهرية والمصروف وصافي كل عميل', go:'section', ic:'▤' },
     2) في MENU_TITLE:  money:'الحسابات',
     3) في renderDrawer:
        else if (drTab === 'money'){ b.innerHTML = (window.MJ_MONEY ? MJ_MONEY.render() : ''); if (window.MJ_MONEY){ MJ_MONEY.mount(b); MJ_MONEY.ensure(); } }
     4) في أول drawerUp:
        if (drTab === 'money' && window.MJ_MONEY && MJ_MONEY.back()) return true;
     5) في index.html قبل app-409b1df8.js:
        <script defer src="mj-money.js?v=BUILD"></script>
   ========================================================================== */
(function () {
  'use strict';

  var URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';

  function db() {
    try { if (typeof SB !== 'undefined' && SB && SB.from) return SB; } catch (e) {}
    if (!window.__mjMoneyClient) {
      if (typeof supabase === 'undefined' || !supabase.createClient) throw new Error('supabase مش محمّل');
      window.__mjMoneyClient = supabase.createClient(URL, KEY);
    }
    return window.__mjMoneyClient;
  }
  function esc(v) {
    if (typeof window.esc === 'function') { try { return window.esc(v); } catch (e) {} }
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function cap() { if (window.__mjMoneyForce) return true; try { return !!(window.capOn && capOn('money')); } catch (e) { return false; } }
  function egp(n) { return '\u2066' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }) + '\u2069 ج'; }
  function num(n) { return '\u2066' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }) + '\u2069'; }
  function mon(v) {
    var t = Date.parse(v || ''); if (isNaN(t)) return '';
    var d = new Date(t);
    var names = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return names[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
  }
  function day(v) {
    var t = Date.parse(v || ''); if (isNaN(t)) return '';
    var d = new Date(t);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function monthStart() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01'; }

  var CAT = {
    ad_spend: { ar: 'إعلان', ic: '◉' },
    salary: { ar: 'أجور', ic: '☗' },
    tools: { ar: 'أدوات', ic: '⚙' },
    freelance: { ar: 'فريلانسر', ic: '✎' },
    print: { ar: 'طباعة', ic: '▣' },
    transport: { ar: 'مواصلات', ic: '⇄' },
    rent: { ar: 'إيجار', ic: '⌂' },
    other: { ar: 'تاني', ic: '•' }
  };

  var S = {
    at: 0, loading: false, err: '', tab: 'over', busy: false, msg: '',
    pnl: [], cm: [], aging: [], due: [], clients: [], exp: [], con: []
  };

  function load(force) {
    if (S.loading) return Promise.resolve(false);
    if (S.at && !force) return Promise.resolve(true);
    if (!cap()) { S.err = ''; S.at = Date.now(); return Promise.resolve(true); }
    S.loading = true; S.err = '';
    var c;
    try { c = db(); } catch (e) { S.loading = false; S.err = (e && e.message) || ''; return Promise.resolve(false); }
    /* ===== NO SCREEN SPINS FOREVER =====
       Seven reads go out together and the screen waits for all of them. If one never answers — a view that was
       redefined and now takes forever, or a request the network swallowed — the promise never settles, `S.at`
       stays 0, and the screen says «بجهّز الحسابات…» for good. That is worse than an error: nothing to read and
       nothing to act on. Each read now has its own 6-second ceiling and names itself when it misses it. */
    var SLOW_MS = 6000;
    function guard(q, label) {
      return Promise.race([
        q,
        new Promise(function (res) {
          setTimeout(function () { res({ error: { message: 'مفيش رد من ' + label + ' خلال ' + Math.round(SLOW_MS / 1000) + ' ثانية' } }); }, SLOW_MS);
        })
      ]);
    }
    return Promise.all([
      guard(c.from('v_month_pnl').select('*'), 'v_month_pnl'),
      guard(c.from('v_client_month').select('*'), 'v_client_month'),
      guard(c.from('v_invoice_aging').select('*'), 'v_invoice_aging'),
      guard(c.from('v_contracts_due').select('*'), 'v_contracts_due'),
      guard(c.from('clients').select('id,name'), 'clients'),
      guard(c.from('expenses').select('*').order('spent_on', { ascending: false }).limit(120), 'expenses'),
      guard(c.from('client_contracts').select('*').order('starts_on', { ascending: false }).limit(60), 'client_contracts')
    ]).then(function (r) {
      var e1 = null;
      ['0', '1', '2', '3', '4', '5', '6'].forEach(function (i) { if (r[i] && r[i].error && !e1) e1 = r[i].error; });
      if (e1) { S.err = e1.message || 'مش قادر أقرا الحسابات'; S.loading = false; return false; }
      S.pnl = r[0].data || [];
      S.cm = r[1].data || [];
      S.aging = r[2].data || [];
      S.due = r[3].data || [];
      S.clients = r[4].data || [];
      S.exp = r[5].data || [];
      S.con = r[6].data || [];
      S.at = Date.now(); S.loading = false; return true;
    }, function (e) { S.err = (e && e.message) || 'مش قادر أقرا'; S.loading = false; return false; });
  }

  function clientName(id) {
    var c = S.clients.filter(function (x) { return x.id === id; })[0];
    return (c && c.name) || String(id || '');
  }
  function monthRow() {
    var m = monthStart();
    return S.pnl.filter(function (r) { return String(r.month).slice(0, 10) === m; })[0] || null;
  }
  function openRows() {
    return S.aging.filter(function (r) { return r.bucket !== 'closed' && Number(r.rest || 0) > 0; });
  }
  function overdueRows() {
    return openRows().filter(function (r) { return r.bucket !== 'due' && r.bucket !== 'no_due'; });
  }
  function activeCon() { return S.con.filter(function (c) { return c.status === 'active'; }); }
  function conOf(id) { return activeCon().filter(function (c) { return c.client_id === id; })[0] || null; }

  function empty(t, s) { return '<div class="empty"><b>' + esc(t) + '</b>' + esc(s || '') + '</div>'; }
  function secRow(b, s) { return '<div class="sec"><b>' + esc(b) + '</b><span>' + esc(s || '') + '</span></div>'; }
  function backRow() {
    return '<button data-mm="back" style="display:flex;align-items:center;gap:6px;background:none;border:0;color:#93a8c2;font:inherit;font-size:12.5px;padding:4px 2px 10px;cursor:pointer">‹ القايمة</button>';
  }
  function field(type, key, label, val) {
    return '<div style="margin-bottom:8px"><div style="font-size:11px;color:#93a8c2;margin-bottom:4px">' + esc(label) + '</div>' +
      '<input data-f="' + key + '" type="' + type + '" value="' + esc(val || '') + '" style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;color:inherit;font:inherit;box-sizing:border-box"></div>';
  }
  var SELST = 'width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;color:inherit;font:inherit;box-sizing:border-box';

  /* ---------- الرسم ---------- */
  function render() {
    if (!cap()) return empty('الحسابات مش متاحة للحساب ده', 'الفلوس بتتفتح لحساب عليه صلاحية money.');
    if (S.err) return empty('مش قادر أفتح الحسابات', S.err);
    if (!S.at) return empty('بجهّز الحسابات…', 'بقرا الإدارة والمصروف.');
    var h = backRow();
    h += tabs();
    if (S.msg) h += '<div style="margin:0 0 8px;font-size:11.5px;color:#e2564a">' + esc(S.msg) + '</div>';
    if (S.tab === 'exp') return h + expensesView();
    if (S.tab === 'con') return h + contractsView();
    return h + overviewView();
  }

  function tabs() {
    var t = [['over', 'نظرة عامة'], ['exp', 'المصروفات'], ['con', 'التعاقدات']];
    return '<div style="display:flex;gap:6px;margin:0 0 10px">' + t.map(function (x) {
      var on = S.tab === x[0];
      return '<button data-mm="tab" data-id="' + x[0] + '" style="flex:1;padding:8px 6px;border-radius:10px;font:inherit;font-size:12px;cursor:pointer;border:1px solid ' +
        (on ? 'rgba(230,182,76,.55)' : 'rgba(255,255,255,.12)') + ';background:' + (on ? 'rgba(230,182,76,.16)' : 'rgba(255,255,255,.04)') +
        ';color:' + (on ? '#e6b64c' : '#93a8c2') + '">' + esc(x[1]) + '</button>';
    }).join('') + '</div>';
  }

  function overviewView() {
    var m = monthRow();
    var collected = m ? Number(m.collected || 0) : 0;
    var spent = m ? Number(m.spent || 0) : 0;
    var net = m ? Number(m.net || 0) : 0;
    var open = openRows().reduce(function (n, r) { return n + Number(r.rest || 0); }, 0);
    var late = overdueRows().reduce(function (n, r) { return n + Number(r.rest || 0); }, 0);

    var h = '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">صافي ' + esc(mon(monthStart())) + '</div>' +
      '<div style="font-size:30px;font-weight:800;line-height:1.2;color:' + (net < 0 ? '#e2564a' : '#eef4fc') + '">' + egp(net) + '</div>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:4px">اتحصّل ' + egp(collected) + ' · مصروف ' + egp(spent) + '</div>' +
      (open ? '<div style="font-size:11px;color:#93a8c2;margin-top:2px">مستحق ' + egp(open) + (late ? ' · منهم متأخر ' + egp(late) : '') + '</div>' : '') +
      '</div>';

    /* محتاج قرار */
    var need = [];
    if (S.due.length) need.push(S.due.length + ' تعاقد قرب يخلص');
    if (overdueRows().length) need.push(overdueRows().length + ' فاتورة متأخرة');
    var noFee = S.clients.filter(function (c) { return !conOf(c.id); });
    if (noFee.length) need.push(noFee.length + ' عميل من غير إدارة مسجلة');
    if (need.length) {
      h += '<div class="card" style="margin:0 0 10px;border-color:rgba(230,182,76,.35)">' +
        '<div style="font-size:11.5px;color:#e6b64c;font-weight:700">محتاج قرار</div>' +
        '<div style="font-size:12px;color:#dfe9f6;margin-top:4px">' + esc(need.join(' · ')) + '</div></div>';
    }

    /* العملاء */
    if (!S.clients.length) return h + empty('مفيش عملاء لسه', 'أول عميل يتضاف، حسابه يظهر هنا.');
    h += secRow(S.clients.length + ' عميل', 'الإدارة · اتحصّل الشهر ده · متأخر');
    h += S.clients.map(function (c) {
      var con = conOf(c.id);
      var rows = S.cm.filter(function (r) { return r.client_id === c.id && String(r.month).slice(0, 10) === monthStart(); });
      var col = rows.reduce(function (n, r) { return n + Number(r.collected || 0); }, 0);
      var fee = con ? Number(con.monthly_fee || 0) : 0;
      var od = S.aging.filter(function (r) { return r.client_id === c.id && r.bucket !== 'closed' && Number(r.rest || 0) > 0; })
        .reduce(function (n, r) { return n + Number(r.rest || 0); }, 0);
      return '<div class="card" style="margin:0 0 8px">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:13.5px">' + esc(c.name) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' +
        (fee ? 'إدارة ' + egp(fee) + '/شهر' : 'مفيش إدارة مسجلة') +
        (od > 0 ? ' · متأخر ' + egp(od) : '') + '</div></div>' +
        '<div style="text-align:left"><b style="font-size:12.5px;color:' + (col > 0 ? '#2fbf71' : '#93a8c2') + '">' + egp(col) + '</b>' +
        '<div style="font-size:10.5px;color:#93a8c2">اتحصّل</div></div></div></div>';
    }).join('');

    /* آخر الشهور */
    /* الشهور الفاضية مش بتتعرض: صف بصفر في كل شهر مش تقرير، هو فراغ */
    var last = S.pnl.filter(function (r) {
      return Number(r.collected || 0) || Number(r.spent || 0) || String(r.month).slice(0, 10) === monthStart();
    }).sort(function (a, b) { return String(a.month) < String(b.month) ? 1 : -1; }).slice(0, 6);
    var any = last.length > 1 || last.some(function (r) { return Number(r.collected || 0) || Number(r.spent || 0); });
    if (any) {
      h += secRow('آخر الشهور', 'محصّل · مصروف · صافي');
      h += last.map(function (r) {
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1"><b style="font-size:12.5px">' + esc(mon(r.month)) + '</b></div>' +
          '<div style="font-size:11.5px;color:#93a8c2">' + num(r.collected) + ' · ' + num(r.spent) + ' · </div>' +
          '<b style="font-size:12px;color:' + (Number(r.net || 0) < 0 ? '#e2564a' : '#2fbf71') + '">' + num(r.net) + '</b></div></div>';
      }).join('');
    }
    return h;
  }

  function expensesView() {
    var h = '';
    var m = monthStart();
    var rows = S.exp.filter(function (x) { return String(x.month).slice(0, 10) === m; });
    var total = rows.reduce(function (n, x) { return n + Number(x.amount || 0); }, 0);
    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">مصروف ' + esc(mon(m)) + '</div>' +
      '<div style="font-size:26px;font-weight:800">' + egp(total) + '</div>' +
      '<button class="btn" data-mm="form" data-id="exp" style="margin-top:10px;width:100%">' +
      (S.form === 'exp' ? 'إلغاء' : '＋ سجّل مصروف') + '</button></div>';

    if (S.form === 'exp') h += expenseForm();

    if (!S.exp.length) return h + '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px">مفيش مصروف مسجل لسه.</div>';
    h += secRow('آخر المصروفات', S.exp.length + '');
    h += S.exp.slice(0, 40).map(function (x) {
      var k = CAT[x.category] || CAT.other;
      return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
        '<div style="width:26px;height:26px;border-radius:8px;background:rgba(230,182,76,.14);color:#e6b64c;display:flex;align-items:center;justify-content:center;font-size:13px">' + k.ic + '</div>' +
        '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(x.title || k.ar) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(k.ar) + (x.client_id ? ' · ' + esc(clientName(x.client_id)) : ' · المكتب') +
        (x.platform ? ' · ' + esc(x.platform) : '') + '</div></div>' +
        '<div style="text-align:left"><b style="font-size:12.5px">' + egp(x.amount) + '</b>' +
        '<div style="font-size:10.5px;color:#93a8c2">' + esc(day(x.spent_on)) + '</div></div></div></div>';
    }).join('');
    return h;
  }

  function expenseForm() {
    var cats = Object.keys(CAT).map(function (k) { return '<option value="' + k + '">' + CAT[k].ar + '</option>'; }).join('');
    var clients = '<option value="">— المكتب (مصروف عام) —</option>' + S.clients.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
    }).join('');
    return '<div class="card" style="margin:0 0 10px">' +
      field('text', 'title', 'البند') +
      field('number', 'amount', 'المبلغ') +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">النوع</div>' +
      '<select data-f="category" style="' + SELST + ';margin-bottom:8px">' + cats + '</select>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">على مين</div>' +
      '<select data-f="client_id" style="' + SELST + ';margin-bottom:8px">' + clients + '</select>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">المنصة (للإعلان)</div>' +
      '<select data-f="platform" style="' + SELST + ';margin-bottom:8px"><option value="">—</option>' +
      ['facebook', 'instagram', 'tiktok', 'google', 'other'].map(function (p) { return '<option value="' + p + '">' + p + '</option>'; }).join('') + '</select>' +
      field('date', 'spent_on', 'التاريخ', today()) +
      '<button class="btn" data-mm="save-exp" style="width:100%">حفظ</button></div>';
  }

  function contractsView() {
    var h = '';
    var act = activeCon();
    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">إدارة شهرية متعاقد عليها</div>' +
      '<div style="font-size:26px;font-weight:800">' + egp(act.reduce(function (n, c) { return n + Number(c.monthly_fee || 0); }, 0)) + '/شهر</div>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:4px">' + act.length + ' تعاقد نشط</div>' +
      '<button class="btn" data-mm="form" data-id="con" style="margin-top:10px;width:100%">' +
      (S.form === 'con' ? 'إلغاء' : '＋ تعاقد جديد') + '</button>' +
      '<button class="btn" data-mm="invoice-month" style="margin-top:6px;width:100%;background:rgba(255,255,255,.06);color:#dfe9f6;border:1px solid rgba(255,255,255,.14)">اعمل فواتير الشهر (مسودة)</button></div>';

    if (S.form === 'con') h += contractForm();

    if (S.due.length) {
      h += secRow('قربت تخلص', S.due.length + '');
      h += S.due.map(function (d) {
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1"><b style="font-size:12.5px">' + esc(d.client_name) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">ينتهي ' + esc(day(d.ends_on)) + '</div></div>' +
          '<b style="font-size:11.5px;color:' + (Number(d.days_left) <= 0 ? '#e2564a' : '#e6b64c') + '">' +
          (d.ends_on ? (Number(d.days_left) <= 0 ? 'خلص' : 'فاضل ' + num(d.days_left) + ' يوم') : 'مفتوح') + '</b></div></div>';
      }).join('');
    }

    if (!S.con.length) return h + '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px">مفيش تعاقدات مسجلة. من غير تعاقد مفيش إيراد يتحسب.</div>';
    h += secRow('التعاقدات', S.con.length + '');
    h += S.con.map(function (c) {
      return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(clientName(c.client_id)) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2">من ' + esc(day(c.starts_on)) +
        (c.ends_on ? ' لحد ' + esc(day(c.ends_on)) : ' · مفتوح') +
        ' · تحصيل يوم ' + esc(c.billing_day) + '</div></div>' +
        '<div style="text-align:left"><b style="font-size:12.5px">' + egp(c.monthly_fee) + '</b>' +
        '<div style="font-size:10.5px;color:' + (c.status === 'active' ? '#2fbf71' : '#93a8c2') + '">' +
        esc(c.status === 'active' ? 'نشط' : c.status === 'paused' ? 'موقوف' : 'خلص') + '</div></div></div></div>';
    }).join('');
    return h;
  }

  function contractForm() {
    var clients = S.clients.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('');
    return '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">العميل</div>' +
      '<select data-f="client_id" style="' + SELST + ';margin-bottom:8px">' + clients + '</select>' +
      field('number', 'monthly_fee', 'الإدارة الشهرية') +
      field('number', 'billing_day', 'يوم التحصيل في الشهر (1-28)', '1') +
      field('date', 'starts_on', 'بيبدأ من', today()) +
      field('date', 'ends_on', 'بينتهي (سيبه فاضي لو مفتوح)') +
      field('number', 'notice_days', 'تنبيه التجديد قبل كام يوم', '30') +
      '<button class="btn" data-mm="save-con" style="width:100%">حفظ التعاقد</button></div>';
  }

  /* ---------- الكتابة ---------- */
  function val(root, k) { var el = root && root.querySelector('[data-f="' + k + '"]'); return el ? String(el.value || '').trim() : ''; }

  function saveExpense(root) {
    if (S.busy) return;
    var amount = Number(val(root, 'amount'));
    if (!(amount > 0)) { S.msg = 'اكتب مبلغ أكبر من صفر'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { amount: amount, category: val(root, 'category') || 'other', title: val(root, 'title') || (CAT[val(root, 'category')] || CAT.other).ar };
    var cid = val(root, 'client_id'); if (cid) row.client_id = cid;
    var pl = val(root, 'platform'); if (pl) row.platform = pl;
    var d = val(root, 'spent_on'); if (d) row.spent_on = d;
    db().from('expenses').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = ''; load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر أحفظ: ' + ((e && e.message) || ''); paint(); });
  }

  function saveContract(root) {
    if (S.busy) return;
    var cid = val(root, 'client_id');
    var fee = Number(val(root, 'monthly_fee'));
    if (!cid) { S.msg = 'اختار العميل'; paint(); return; }
    if (!(fee >= 0)) { S.msg = 'اكتب الإدارة الشهرية'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { client_id: cid, monthly_fee: fee, status: 'active' };
    var bd = Number(val(root, 'billing_day')); if (bd >= 1 && bd <= 28) row.billing_day = bd;
    var st = val(root, 'starts_on'); if (st) row.starts_on = st;
    var en = val(root, 'ends_on'); if (en) row.ends_on = en;
    var nd = Number(val(root, 'notice_days')); if (nd > 0) row.notice_days = nd;
    db().from('client_contracts').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = ''; load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر أحفظ: ' + ((e && e.message) || ''); paint(); });
  }

  function invoiceMonth() {
    if (S.busy) return;
    var go = true;
    try { go = window.confirm('هيتعمل فاتورة مسودة لكل تعاقد نشط للشهر ده. مفيش إرسال ولا دفع. نكمل؟'); } catch (e) {}
    if (!go) return;
    S.busy = true; S.msg = '';
    db().rpc('mj_invoice_month', { p_month: today() }).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر: ' + (r.error.message || ''); paint(); return; }
      var n = (r && typeof r.data === 'number') ? r.data : null;
      S.msg = '';
      if (window.toast) { try { toast(n === 0 ? 'مفيش تعاقد محتاج فاتورة الشهر ده' : 'اتعملت ' + n + ' فاتورة مسودة'); } catch (e) {} }
      load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  /* ---------- التوصيل ---------- */
  function body() { return document.getElementById('dr-body'); }
  function paint() {
    if (window.__mjMoneyRoot) { window.__mjMoneyRoot.innerHTML = render(); return; }
    if (body() && typeof window.renderDrawer === 'function') { window.renderDrawer(); return; }
    if (window.__mjMoneyRoot) { window.__mjMoneyRoot.innerHTML = render(); }
  }

  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-mm]') : null;
    if (!b) return;
    var a = b.getAttribute('data-mm'), id = b.getAttribute('data-id') || '';
    var root = S.root || body() || document;
    if (a === 'back') { S.tab = 'over'; S.form = ''; S.msg = ''; paint(); return; }
    if (a === 'tab') { S.tab = id; S.form = ''; S.msg = ''; paint(); return; }
    if (a === 'form') { S.form = (S.form === id) ? '' : id; S.msg = ''; paint(); return; }
    if (a === 'save-exp') { saveExpense(root); return; }
    if (a === 'save-con') { saveContract(root); return; }
    if (a === 'invoice-month') { invoiceMonth(); return; }
    if (a === 'refresh') { load(true).then(paint); return; }
  }

  window.MJ_MONEY = {
    render: render,
    load: load,
    paint: paint,
    back: function () {
      if (S.form) { S.form = ''; return true; }
      if (S.tab !== 'over') { S.tab = 'over'; return true; }
      return false;
    },
    mount: function (root) {
      if (!root) return;
      S.root = root;
      if (root.__mjMoney) return;
      root.__mjMoney = true;
      root.addEventListener('click', onClick);
    },
    ensure: function () {
      if (S.loading) return;
      if (!S.at) load(true).then(function () { paint(); });
    },
    __mountTest: function (el) { window.__mjMoneyRoot = el; S.root = el; el.addEventListener('click', onClick); return load(true).then(function () { el.innerHTML = render(); }); }
  };
})();
