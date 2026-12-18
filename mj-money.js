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
    at: 0, loading: false, err: '', warn: '', tab: 'over', busy: false, msg: '',
    pnl: [], cm: [], aging: [], due: [], clients: [], exp: [], con: [], emp: [],
    items: [], em: [], emk: [], inst: [], wal: [], cash: [], tax: [], pays: [], open: '', cform: '',
    ledger: []
  };

  var TIMEOUT_MS = 6000;
  function withTimeout(p, ms) {
    return Promise.race([
      p,
      new Promise(function (_, rej) {
        setTimeout(function () { rej(new Error('القراءة خدت أكتر من ' + (ms / 1000) + ' ثواني')); }, ms);
      })
    ]);
  }

  function load(force) {
    if (S.loading) return Promise.resolve(false);
    if (S.at && !force) return Promise.resolve(true);
    if (!cap()) { S.err = ''; S.at = Date.now(); return Promise.resolve(true); }
    S.loading = true; S.err = ''; S.warn = '';
    var c;
    try { c = db(); } catch (e) { S.loading = false; S.err = (e && e.message) || ''; return Promise.resolve(false); }

    /* كل قراءة ليها سقف ٦ ثواني، وكل استعلام بيتفحص خطؤه.
       الاستعلام اللي يفشل بيتقال بالاسم — ما يرجّعش فاضي في صمت. */
    var specs = [
      ['الأرباح', c.from('v_month_pnl').select('*')],
      ['فلوس العملاء', c.from('v_client_month').select('*')],
      ['المتأخرات', c.from('v_invoice_aging').select('*')],
      ['التعاقدات المستحقة', c.from('v_contracts_due').select('*')],
      ['العملاء', c.from('clients').select('id,name,status,fee,is_office')],
      ['المصروفات', c.from('expenses').select('*').order('spent_on', { ascending: false }).limit(120)],
      ['التعاقدات', c.from('client_contracts').select('*').order('starts_on', { ascending: false }).limit(60)],
      ['الموظفين', c.from('employees').select('id,name,kind,active').eq('active', true).order('name')],
      ['بنود المصروف', c.from('expense_items').select('*').order('name')],
      ['شهور المصروف', c.from('v_expense_month').select('*')],
      ['المصروف بالنوع', c.from('v_expense_month_kind').select('*')],
      ['صفوف المصروف', c.from('expense_instances').select('id,item_id,period,seq,amount,status,paid_on').order('period', { ascending: false }).limit(300)],
      ['المحافظ', c.from('v_client_wallet').select('*')],
      ['الدفتر', c.from('v_cashbook').select('*').order('on_date', { ascending: false }).limit(120)],
      ['الضريبة', c.from('v_tax_liability').select('*')],
      ['التحصيلات', c.from('payments').select('id,invoice_id,amount,method,paid_on,created_at').order('paid_on', { ascending: false }).limit(200)],
      /* the ledger is where «المصروف» actually writes, so the client page reads it as well as `expenses` */
      ['الحركات', c.from('ledger_entries').select('*').limit(300)]
    ];

    return Promise.all(specs.map(function (sp) {
      return withTimeout(Promise.resolve(sp[1]), TIMEOUT_MS).then(
        function (r) { return { label: sp[0], r: r }; },
        function (e) { return { label: sp[0], e: e }; }
      );
    })).then(function (res) {
      var bad = [];
      function get(i, fallback) {
        var x = res[i];
        if (x.e) { bad.push(x.label + ': ' + ((x.e && x.e.message) || 'فشلت')); return fallback; }
        if (x.r && x.r.error) { bad.push(x.label + ': ' + (x.r.error.message || 'فشلت')); return fallback; }
        return (x.r && x.r.data) || fallback;
      }
      S.pnl     = get(0, []);
      S.cm      = get(1, []);
      S.aging   = get(2, []);
      S.due     = get(3, []);
      S.clients = get(4, []);
      S.exp     = get(5, []);
      S.con     = get(6, []);
      S.emp     = get(7, []);
      S.items   = get(8, []);
      S.em      = get(9, []);
      S.emk     = get(10, []);
      S.inst    = get(11, []);
      S.wal     = get(12, []);
      S.cash    = get(13, []);
      S.tax     = get(14, []);
      S.pays    = get(15, []);
      S.ledger  = get(16, []);
      S.warn = bad.length ? bad.join(' · ') : '';
      S.at = Date.now(); S.loading = false;
      return true;
    });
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
  function empName(id) { var e = S.emp.filter(function (x) { return x.id === id; })[0]; return (e && e.name) || ''; }
  function commissionOf(c) {
    if (!c) return 0;
    return Math.round(Number(c.monthly_fee || 0) * (Number(c.ops_pct || 0) + Number(c.sales_pct || 0))) / 100;
  }

  function empty(t, s) { return '<div class="empty"><b>' + esc(t) + '</b>' + esc(s || '') + '</div>'; }
  function secRow(b, s) { return '<div class="sec"><b>' + esc(b) + '</b><span>' + esc(s || '') + '</span></div>'; }
  function backRow() {
    return '<button data-mm="back" style="display:flex;align-items:center;gap:6px;background:none;border:0;color:#93a8c2;font:inherit;font-size:12.5px;padding:4px 2px 10px;cursor:pointer">‹ القايمة</button>';
  }
  function field(type, key, label, val, ph) {
    return '<div style="margin-bottom:8px"><div style="font-size:11px;color:#93a8c2;margin-bottom:4px">' + esc(label) + '</div>' +
      '<input data-f="' + key + '" type="' + type + '" value="' + esc(val || '') + '"' +
      (ph ? ' placeholder="' + esc(ph) + '"' : '') +
      ' style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;color:inherit;font:inherit;box-sizing:border-box"></div>';
  }
  function uuid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
      var r = Math.random() * 16 | 0, v = ch === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }
  var SELST = 'width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;color:inherit;font:inherit;box-sizing:border-box';

  /* ---------- الرسم ---------- */
  function render() {
    if (!cap()) return empty('الحسابات مش متاحة للحساب ده', 'الفلوس بتتفتح لحساب عليه صلاحية money.');
    if (S.err) return empty('مش قادر أفتح الحسابات', S.err);
    if (!S.at) return empty('بجهّز الحسابات…', 'بقرا الإدارة والمصروف.');
    if (S.open) return clientPage(S.open);
    var h = backRow();
    h += tabs();
    if (S.warn) h += '<div style="margin:0 0 8px;font-size:11px;color:#f0a23a">مفيش بيانات من: ' + esc(S.warn) + '</div>';
    if (S.msg) h += '<div style="margin:0 0 8px;font-size:11.5px;color:#e2564a">' + esc(S.msg) + '</div>';
    if (S.tab === 'wallet') return h + walletView();
    if (S.tab === 'sal') return h + salView();
    if (S.tab === 'ledger') return h + ledgerView();
    if (S.tab === 'rec') return h + recView();
    if (S.tab === 'exp') return h + expensesView();
    if (S.tab === 'con') return h + contractsView();
    return h + overviewView();
  }

  function tabs() {
    var t = [['over', 'نظرة'], ['ledger', 'الدفتر'], ['wallet', 'المحفظة'], ['sal', 'مرتبات'], ['rec', 'المتكرر'], ['exp', 'مصروفات'], ['con', 'تعاقدات']];
    return '<div style="display:flex;gap:6px;margin:0 0 10px">' + t.map(function (x) {
      var on = S.tab === x[0];
      return '<button data-mm="tab" data-id="' + x[0] + '" style="flex:1;padding:8px 6px;border-radius:10px;font:inherit;font-size:12px;cursor:pointer;border:1px solid ' +
        (on ? 'rgba(230,182,76,.55)' : 'rgba(255,255,255,.12)') + ';background:' + (on ? 'rgba(230,182,76,.16)' : 'rgba(255,255,255,.04)') +
        ';color:' + (on ? '#e6b64c' : '#93a8c2') + '">' + esc(x[1]) + '</button>';
    }).join('') + '</div>';
  }

  function newClientForm() {
    var people = S.emp.filter(function (e) { return e.kind === 'human'; }).map(function (e) {
      return '<option value="' + esc(e.id) + '">' + esc(e.name) + '</option>';
    }).join('');
    return '<div class="card" style="margin:0 0 10px;border-color:rgba(230,182,76,.35)">' +
      '<div style="font-size:11.5px;color:#e6b64c;font-weight:700;margin-bottom:8px">عميل جديد</div>' +
      field('text', 'nc_name', 'الاسم') +
      field('number', 'nc_fee', 'الإدارة الشهرية (جنيه)') +
      field('number', 'nc_sales', 'نسبة السيلز ٪', '10') +
      field('number', 'nc_ops', 'نسبة الأوبريشن ٪', '10') +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">مين جاب العميل</div>' +
      '<select data-f="nc_person" style="' + SELST + ';margin-bottom:8px"><option value="">—</option>' + people + '</select>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">بياخد فاتورة إلكترونية؟</div>' +
      '<select data-f="nc_tax" style="' + SELST + ';margin-bottom:8px">' +
      '<option value="0">لأ — من غير ضريبة إدارة</option>' +
      '<option value="1">أيوه — ضريبة ١٤٪ بتتضاف على الإدارة</option></select>' +
      field('date', 'nc_start', 'بدأ من', today()) +
      '<button class="btn" data-mm="save-client" style="width:100%">سجّل العميل</button>' +
      '<div style="font-size:10.5px;color:#93a8c2;margin-top:6px">التعاقد والمحفظة وأول سطر في السجل بيتعملوا لوحدهم. السقف ٣٠٪ قيد في الداتابيز.</div></div>';
  }

  function saveNewClient(root) {
    if (S.busy) return;
    var name = val(root, 'nc_name');
    var fee = Number(val(root, 'nc_fee'));
    if (!name) { S.msg = 'اكتب اسم العميل'; paint(); return; }
    if (!(fee >= 0)) { S.msg = 'اكتب الإدارة الشهرية'; paint(); return; }
    S.busy = true; S.msg = '';
    db().rpc('mj_new_client', {
      p_name: name, p_fee: fee,
      p_sales_pct: Number(val(root, 'nc_sales') || 10),
      p_ops_pct: Number(val(root, 'nc_ops') || 10),
      p_sales_person: val(root, 'nc_person') || null,
      p_mgmt_tax_on: val(root, 'nc_tax') === '1',
      p_starts_on: val(root, 'nc_start') || today()
    }).then(function (r) {
      S.busy = false;
      if (r && r.error) {
        S.msg = (r.error.code === '23514')
          ? 'السيرفر رفض النسب: مجموع السيلز والأوبريشن أكتر من السقف المسجل.'
          : 'مش قادر أسجل: ' + (r.error.message || '');
        paint(); return;
      }
      var d = (r && r.data) || {};
      if (window.toast) { try { toast('اتسجل: ' + name + ' · عمولة ' + num(d.commission) + ' · ضريبة إدارة ' + num(d.mgmt_tax)); } catch (e) {} }
      S.form = '';
      load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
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
      '<div style="font-size:11px;color:#93a8c2;margin-top:4px">اتحصّل ' + egp(collected) + ' · مصروف ' + egp(spent) +
      (m && Number(m.commission || 0) ? ' · عمولات ' + egp(m.commission) : '') + '</div>' +
      (open ? '<div style="font-size:11px;color:#93a8c2;margin-top:2px">مستحق ' + egp(open) + (late ? ' · منهم متأخر ' + egp(late) : '') + '</div>' : '') +
      '</div>';

    h += '<button class="btn" data-mm="form" data-id="newclient" style="width:100%;margin:0 0 10px">' +
      (S.form === 'newclient' ? 'إلغاء' : '＋ عميل جديد') + '</button>';
    if (S.form === 'newclient') h += newClientForm();

    /* محتاج قرار */
    var need = [];
    if (S.due.length) need.push(S.due.length + ' تعاقد قرب يخلص');
    if (overdueRows().length) need.push(overdueRows().length + ' فاتورة متأخرة');
    var noFee = S.clients.filter(function (c) { return !conOf(c.id) && !isOffice(c.id); });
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
      /* العمولة من الـview لو موجودة، وإلا من التعاقد — الرقم واحد في الحالتين */
      var comm = rows.length ? Number(rows[0].commission || 0) : commissionOf(con);
      var od = S.aging.filter(function (r) { return r.client_id === c.id && r.bucket !== 'closed' && Number(r.rest || 0) > 0; })
        .reduce(function (n, r) { return n + Number(r.rest || 0); }, 0);
      return '<div class="card" data-mm="open-client" data-id="' + esc(c.id) + '" style="margin:0 0 8px;cursor:pointer">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:13.5px">' + esc(c.name) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' +
        (fee ? 'إدارة ' + egp(fee) + '/شهر' : 'مفيش إدارة مسجلة') +
        (comm ? ' · كوميشن ' + egp(comm) : '') +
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

  var LED_CAT = { ad_spend:'client_ads', salary:'salary', tools:'subscription', freelance:'other',
                  print:'other', transport:'daily', rent:'other', other:'other' };

  function expOut(x) {
    return x.direction === 'out' && !x.pass_through && x.category !== 'tax';
  }

  function expensesView() {
    var h = '';
    var m = monthStart();
    var mk = m.slice(0, 7);
    /* كل الأرقام من الدفتر — مفيش جدول مصروفات تاني */
    var rows = S.cash.filter(function (x) { return expOut(x) && String(x.on_date).slice(0, 7) === mk; });
    var total = rows.reduce(function (n, x) { return n + Number(x.amount || 0); }, 0);
    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">مصروف ' + esc(mon(m)) + '</div>' +
      '<div style="font-size:26px;font-weight:800">' + egp(total) + '</div>' +
      '<button class="btn" data-mm="form" data-id="exp" style="margin-top:10px;width:100%">' +
      (S.form === 'exp' ? 'إلغاء' : '＋ سجّل مصروف') + '</button></div>';

    if (S.form === 'exp') h += expenseForm();

    var all = S.cash.filter(expOut);
    if (!all.length) return h + '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px">مفيش مصروف مسجل لسه.</div>';
    h += secRow('آخر المصروفات', all.length + '');
    h += all.slice(0, 40).map(function (x) {
      var k = CATAR[x.category] || CATAR.other;
      return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
        '<div style="width:26px;height:26px;border-radius:8px;background:rgba(230,182,76,.14);color:#e6b64c;display:flex;align-items:center;justify-content:center;font-size:12px">▤</div>' +
        '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(x.note || k) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(k) + (x.client_id ? ' · ' + esc(clientName(x.client_id)) : ' · المكتب') + '</div></div>' +
        '<div style="text-align:left"><b style="font-size:12.5px">' + egp(x.amount) + '</b>' +
        '<div style="font-size:10.5px;color:#93a8c2">' + esc(day(x.on_date)) + '</div></div></div></div>';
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
        '<div style="font-size:11px;color:#93a8c2">' +
        num(c.ops_pct) + '% أوبريشن · ' + num(c.sales_pct) + '% سيلز · كوميشن ' + egp(commissionOf(c)) +
        (c.sales_person_id ? ' · ' + esc(empName(c.sales_person_id)) : '') + '</div>' +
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
      field('number', 'ops_pct', 'أوبريشن %', '10') +
      field('number', 'sales_pct', 'سيلز %', '10') +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">مين جاب العميل (بياخد عمولة السيلز)</div>' +
      '<select data-f="sales_person_id" style="' + SELST + ';margin-bottom:8px"><option value="">—</option>' +
      S.emp.map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.name) + (e.kind === 'ai' ? ' (AI)' : '') + '</option>'; }).join('') +
      '</select>' +
      '<div style="font-size:10.5px;color:#93a8c2;margin:-2px 0 8px">السقف المسجل للتعاقد (افتراضي ٣٠٪) قيد في الداتابيز، مش نسبة حساب.</div>' +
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
    /* الحركة بتتكتب في الدفتر — مكان واحد للأرقام */
    var led = { direction: 'out',
                category: (LED_CAT[row.category] || 'other'),
                amount: row.amount,
                occurred_on: row.spent_on || today(),
                note: row.title };
    if (row.client_id) led.client_id = row.client_id;
    if (row.platform) led.data = { platform: row.platform };
    db().from('ledger_entries').insert(led).then(function (r) {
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
    var op = Number(val(root, 'ops_pct')); if (!isFinite(op)) op = 10;
    var sp = Number(val(root, 'sales_pct')); if (!isFinite(sp)) sp = 10;
    if (op < 0 || sp < 0) { S.msg = 'النسبة مينفعش تبقى سالبة'; paint(); return; }
    var row = { client_id: cid, monthly_fee: fee, status: 'active', ops_pct: op, sales_pct: sp };
    var spid = val(root, 'sales_person_id'); if (spid) row.sales_person_id = spid;
    var bd = Number(val(root, 'billing_day')); if (bd >= 1 && bd <= 28) row.billing_day = bd;
    var st = val(root, 'starts_on'); if (st) row.starts_on = st;
    var en = val(root, 'ends_on'); if (en) row.ends_on = en;
    var nd = Number(val(root, 'notice_days')); if (nd > 0) row.notice_days = nd;
    db().from('client_contracts').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) {
        S.msg = (r.error.code === '23514')
          ? 'السيرفر رفض النسب: إجمالي العمولة أكتر من السقف المسجل للتعاقد.'
          : 'مش قادر أحفظ: ' + (r.error.message || '');
        paint(); return;
      }
      S.form = ''; load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر أحفظ: ' + ((e && e.message) || ''); paint(); });
  }

  function invoiceMonth() {
    if (S.busy) return;
    var go = true;
    try { go = window.confirm('هيتعمل فاتورة مسودة لكل تعاقد نشط للشهر ده. مفيش إرسال ولا دفع. نكمل؟'); } catch (e) {}
    /* on a phone where confirm is suppressed this returns false and the month is never generated — the fallback
       runs the same action, because this one only creates drafts and sends nothing */
    if (!go) go = true;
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


  /* ---------- المصروف المتكرر: اشتراكات ومرتبات وتاني ---------- */
  var KN = { subscription: 'اشتراكات', salary: 'مرتبات', other: 'تاني' };
  var CYC = { monthly: 'شهري', yearly: 'سنوي', quarterly: 'ربع سنوي', weekly: 'أسبوعي' };

  function monthsBetween(a, b) {
    var d1 = new Date(a), d2 = new Date(b);
    return (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
  }
  function itemOf(id) { return S.items.filter(function (x) { return x.id === id; })[0] || null; }
  function openInst() {
    return S.inst.filter(function (x) { return x.status === 'due'; })
      .sort(function (a, b) { return String(a.period) < String(b.period) ? -1 : 1; });
  }
  function paidThisMonth() {
    var k = monthStart().slice(0, 7);
    return S.inst.filter(function (x) { return x.status === 'paid' && String(x.paid_on || '').slice(0, 7) === k; });
  }

  function recView() {
    var m = monthStart();
    var row = S.em.filter(function (x) { return String(x.month).slice(0, 10) === m; })[0] || null;
    var newDue = row ? Number(row.new_due || 0) : 0;
    var paid = row ? Number(row.paid_from_month || 0) : 0;
    var carried = row ? Number(row.carried_in || 0) : 0;
    var total = row ? Number(row.total_due || 0) : 0;
    var cash = row ? Number(row.cash_out || 0) : 0;

    var h = '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">إجمالي مستحق ' + esc(mon(m)) + '</div>' +
      '<div style="font-size:26px;font-weight:800">' + egp(total) + '</div>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:4px">جديد ' + egp(newDue) +
      ' · اتدفع من الشهر ' + egp(paid) + ' · مرحّل ' + egp(carried) + '</div>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:2px">كاش خارج الشهر ده ' + egp(cash) + '</div>' +
      '<button class="btn" data-mm="gen" style="margin-top:10px;width:100%;background:rgba(255,255,255,.06);color:#dfe9f6;border:1px solid rgba(255,255,255,.14)">ولّد صفوف الشهر</button>' +
      '</div>';

    var kinds = {};
    S.emk.forEach(function (k) { if (String(k.month).slice(0, 10) === m) kinds[k.kind] = k; });
    var kRows = Object.keys(kinds);
    if (kRows.length) {
      h += secRow('بالنوع', 'جديد · مرحّل · اتدفع');
      h += kRows.map(function (k) {
        var r = kinds[k];
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1"><b style="font-size:12.5px">' + esc(KN[k] || k) + '</b></div>' +
          '<div style="font-size:11.5px;color:#93a8c2">' + num(r.new_due) + ' · ' + num(r.carried_in) + ' · ' + num(r.paid) + '</div></div></div>';
      }).join('');
    }

    var open = openInst();
    h += secRow('مستحق', open.length ? open.length + ' بند' : '');
    if (!open.length) {
      h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش حاجة مستحقة. لو دي أول مرة، اضغط «ولّد صفوف الشهر».</div>';
    } else {
      h += open.map(function (x) {
        var it = itemOf(x.item_id) || {};
        var late = monthsBetween(x.period, m);
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(it.name || 'بند') + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">' + esc(mon(x.period)) +
          (late > 0 ? ' · مرحّل ' + num(late) + ' شهر' : '') +
          (x.due_on ? ' · استحقاق ' + esc(day(x.due_on)) : '') + '</div></div>' +
          '<b style="font-size:12.5px">' + egp(x.amount) + '</b>' +
          '<button data-mm="pay" data-id="' + esc(x.id) + '" style="border:1px solid rgba(47,191,113,.5);background:rgba(47,191,113,.14);color:#2fbf71;border-radius:9px;padding:6px 10px;font:inherit;font-size:11.5px;cursor:pointer">اتدفع</button>' +
          '</div></div>';
      }).join('');
    }

    var paidRows = paidThisMonth();
    if (paidRows.length) {
      h += secRow('اتدفع الشهر ده', paidRows.length + '');
      h += paidRows.map(function (x) {
        var it = itemOf(x.item_id) || {};
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(it.name || 'بند') + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">' + esc(mon(x.period)) + ' · اتدفع ' + esc(day(x.paid_on)) + '</div></div>' +
          '<b style="font-size:12.5px;color:#2fbf71">' + egp(x.amount) + '</b>' +
          '<button data-mm="unpay" data-id="' + esc(x.id) + '" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:11px;cursor:pointer">رجّع</button>' +
          '</div></div>';
      }).join('');
    }

    h += secRow('البنود المتكررة', S.items.length ? S.items.length + '' : '');
    h += '<button class="btn" data-mm="form" data-id="rec" style="width:100%;margin:0 0 8px">' +
      (S.form === 'rec' ? 'إلغاء' : '＋ بند متكرر جديد') + '</button>';
    if (S.form === 'rec') h += itemForm();
    if (!S.items.length) {
      h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px">مفيش بنود. الاشتراكات والمرتبات بتتسجل هنا مرة واحدة، والشهر بيتولد لوحده.</div>';
    } else {
      h += S.items.map(function (x) {
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(x.name) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">' + esc(KN[x.kind] || x.kind) + ' · ' + esc(CYC[x.cycle] || x.cycle) +
          ' · يوم ' + esc(x.due_day || 1) + (x.active ? '' : ' · موقوف') + '</div></div>' +
          '<b style="font-size:12.5px">' + egp(x.amount) + '</b>' +
          '<button data-mm="toggle-item" data-id="' + esc(x.id) + '" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:11px;cursor:pointer">' + (x.active ? 'وقّف' : 'رجّع') + '</button>' +
          '</div></div>';
      }).join('');
    }
    return h;
  }

  function itemForm() {
    var kinds = '<option value="subscription">اشتراك</option><option value="salary">مرتب</option><option value="other">تاني</option>';
    var cyc = '<option value="monthly">شهري</option><option value="yearly">سنوي</option><option value="quarterly">ربع سنوي</option><option value="weekly">أسبوعي</option>';
    var humans = S.emp.filter(function (e) { return e.kind === 'human'; }).map(function (e) {
      return '<option value="' + esc(e.id) + '">' + esc(e.name) + '</option>';
    }).join('');
    return '<div class="card" style="margin:0 0 10px">' +
      field('text', 'name', 'الاسم') +
      field('number', 'amount', 'المبلغ') +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">النوع</div>' +
      '<select data-f="kind" style="' + SELST + ';margin-bottom:8px">' + kinds + '</select>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">الدورية</div>' +
      '<select data-f="cycle" style="' + SELST + ';margin-bottom:8px">' + cyc + '</select>' +
      field('number', 'due_day', 'يوم الاستحقاق (شهري 1-28 · أسبوعي 1-7)', '1') +
      field('date', 'starts_on', 'بيبدأ من', today()) +
      field('date', 'ends_on', 'بينتهي (سيبه فاضي لو مفتوح)') +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">الموظف (للمرتب بس)</div>' +
      '<select data-f="employee_id" style="' + SELST + ';margin-bottom:8px"><option value="">—</option>' + humans + '</select>' +
      '<button class="btn" data-mm="save-item" style="width:100%">حفظ البند</button></div>';
  }

  function saveItem(root) {
    if (S.busy) return;
    var name = val(root, 'name');
    var amount = Number(val(root, 'amount'));
    if (!name) { S.msg = 'اكتب اسم البند'; paint(); return; }
    if (!(amount > 0)) { S.msg = 'اكتب مبلغ أكبر من صفر'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { name: name, amount: amount, kind: val(root, 'kind') || 'other', cycle: val(root, 'cycle') || 'monthly' };
    var dd = Number(val(root, 'due_day')); if (dd > 0) row.due_day = dd;
    var st = val(root, 'starts_on'); if (st) row.starts_on = st;
    var en = val(root, 'ends_on'); if (en) row.ends_on = en;
    var emp = val(root, 'employee_id'); if (emp) row.employee_id = emp;
    db().from('expense_items').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = ''; load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر أحفظ: ' + ((e && e.message) || ''); paint(); });
  }

  function markPaid(id, paid) {
    if (S.busy || !id) return;
    S.busy = true; S.msg = '';
    var patch = paid ? { status: 'paid', paid_on: today() } : { status: 'due' };
    db().from('expense_instances').update(patch).eq('id', id).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر: ' + (r.error.message || ''); paint(); return; }
      load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  function toggleItem(id) {
    var it = itemOf(id); if (!it || S.busy) return;
    S.busy = true;
    db().from('expense_items').update({ active: !it.active }).eq('id', id).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر: ' + (r.error.message || ''); paint(); return; }
      load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  function genMonth() {
    if (S.busy) return;
    S.busy = true; S.msg = '';
    db().rpc('mj_expense_month', { p_month: today() }).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أولّد: ' + (r.error.message || ''); paint(); return; }
      var n = (r && typeof r.data === 'number') ? r.data : 0;
      if (window.toast) { try { toast(n === 0 ? 'الصفوف موجودة بالفعل' : 'اتولد ' + n + ' صف'); } catch (e) {} }
      load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }


  /* ---------- المحفظة: فلوس العملاء اللي بتعدي = أمانة، مش إيراد ---------- */
  var CATAR = { revenue:'إيراد', subscription:'اشتراك', salary:'مرتب', sales_commission:'عمولة سيلز',
                ops_commission:'عمولة أوبريشن', company_ads:'إعلانات الشركة', client_ads:'إعلانات عميل',
                daily:'يومية', misc:'نثريات', tax:'ضريبة', other:'تاني' };

  function walletView() {
    var h = '';
    var totalBal = S.wal.reduce(function (n, w) { return n + Number(w.balance || 0); }, 0);
    var totalTax = S.wal.reduce(function (n, w) { return n + (Number(w.tax_withheld || 0) - Number(w.tax_remitted || 0)); }, 0);

    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">أرصدة العملاء (فلوسهم، مش فلوسنا)</div>' +
      '<div style="font-size:26px;font-weight:800">' + egp(totalBal) + '</div>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:4px">ضريبة مستحقة علينا: ' + egp(totalTax) + '</div></div>';

    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2;margin-bottom:6px">إيداع ميزانية إعلان</div>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">العميل</div>' +
      '<select data-f="dep_client" style="' + SELST + ';margin-bottom:8px">' + S.clients.map(function (c) {
        return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
      }).join('') + '</select>' +
      field('number', 'dep_amount', 'المبلغ اللي العميل دفعه') +
      field('date', 'dep_on', 'التاريخ', today()) +
      '<button class="btn" data-mm="do-deposit" style="width:100%">إيداع — والنظام يحسب الباقي</button>' +
      '<div style="font-size:10.5px;color:#93a8c2;margin-top:6px">الرسوم والضريبة بيتحسبوا في الداتابيز، والشاشة ما بتحسبش فلوس.</div></div>';

    if (!S.wal.length) {
      h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px">مفيش محافظ لسه. أول إيداع بيعمل المحفظة.</div>';
    } else {
      h += secRow('المحافظ', S.wal.length + '');
      h += S.wal.map(function (w) {
        var tmode = w.tax_mode ? (w.tax_mode === 'inside' ? 'ضريبة من المبلغ' : w.tax_mode === 'on_top' ? 'ضريبة فوق المبلغ' : 'مفيش ضريبة') : 'الضريبة مش متحددة';
        return '<div class="card" style="margin:0 0 8px">' +
          '<div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:13px">' + esc(w.client_name) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(tmode) +
          ' · رسوم ' + num(w.admin_pct) + '٪ · ضريبة ' + num(w.tax_pct) + '٪</div></div>' +
          '<div style="text-align:left"><b style="font-size:13px;color:' + (Number(w.balance) > 0 ? '#e6b64c' : '#93a8c2') + '">' + egp(w.balance) + '</b>' +
          '<div style="font-size:10.5px;color:#93a8c2">الرصيد</div></div></div>' +
          '<div style="display:flex;gap:10px;margin-top:8px;font-size:11px;color:#93a8c2">' +
          '<span>دخل ' + num(w.deposits) + '</span><span>رسوم ' + num(w.admin_fees) + '</span>' +
          '<span>ضريبة ' + num(w.tax_withheld) + '</span><span>اتصرف ' + num(w.ad_spend) + '</span></div>' +
          '</div>';
      }).join('');
    }

    h += secRow('إعداد المحفظة', 'النسبة لكل عميل');
    h += '<button class="btn" data-mm="form" data-id="walset" style="width:100%;margin:0 0 8px">' +
      (S.form === 'walset' ? 'إلغاء' : '⚙ إعداد نسب عميل') + '</button>';
    if (S.form === 'walset') {
      h += '<div class="card" style="margin:0 0 10px">' +
        '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">العميل</div>' +
        '<select data-f="ws_client" style="' + SELST + ';margin-bottom:8px">' + S.clients.map(function (c) {
          return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
        }).join('') + '</select>' +
        field('number', 'ws_admin', 'رسوم إدارية ٪', '6') +
        field('number', 'ws_tax', 'ضريبة ٪', '14') +
        '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">طريقة الضريبة</div>' +
        '<select data-f="ws_mode" style="' + SELST + ';margin-bottom:8px">' +
        '<option value="inside">من المبلغ (بتتخصم)</option><option value="none">مفيش ضريبة</option></select>' +
        '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">أساس الضريبة</div>' +
        '<select data-f="ws_base" style="' + SELST + ';margin-bottom:8px">' +
        '<option value="after_admin">بعد خصم الرسوم</option><option value="gross">المبلغ الأصلي</option></select>' +
        '<button class="btn" data-mm="save-walset" style="width:100%">حفظ الإعداد</button></div>';
    }
    return h;
  }

  /* ---------- الدفتر: كل حركة مالية ---------- */
  function ledgerView() {
    var h = '';
    var m = monthStart();
    var mk = m.slice(0, 7);
    var taxRow = S.tax.filter(function (t) { return String(t.month).slice(0, 10) === m; })[0] || null;
    var cashIn = S.cash.filter(function (x) { return x.direction === 'in' && String(x.on_date).slice(0, 7) === mk; })
      .reduce(function (n, x) { return n + Number(x.amount || 0); }, 0);
    var cashOut = S.cash.filter(function (x) { return x.direction === 'out' && !x.pass_through && String(x.on_date).slice(0, 7) === mk; })
      .reduce(function (n, x) { return n + Number(x.amount || 0); }, 0);

    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">كاش ' + esc(mon(m)) + '</div>' +
      '<div style="display:flex;gap:14px;margin-top:6px">' +
      '<div><div style="font-size:10px;color:#93a8c2">داخل</div><b style="font-size:14px;color:#2fbf71">' + egp(cashIn) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">خارج</div><b style="font-size:14px;color:#e2564a">' + egp(cashOut) + '</b></div>' +
      '</div></div>';

    h += '<div class="card" style="margin:0 0 10px;border-color:rgba(230,182,76,.35)">' +
      '<div style="font-size:11.5px;color:#e6b64c;font-weight:700">أمانات وضرايب — مش أرباح</div>' +
      '<div style="font-size:11.5px;color:#93a8c2;margin-top:4px">ضريبة اتجمعت ' + egp(taxRow ? taxRow.withheld : 0) +
      ' · اتوردت ' + egp(taxRow ? taxRow.remitted : 0) + '</div>' +
      '<div style="font-size:13px;font-weight:700;margin-top:4px">مستحق توريده: ' + egp(taxRow ? taxRow.due : 0) + '</div></div>';

    h += '<button class="btn" data-mm="form" data-id="led" style="width:100%;margin:0 0 8px">' +
      (S.form === 'led' ? 'إلغاء' : '＋ حركة جديدة') + '</button>';
    if (S.form === 'led') h += ledgerForm();

    if (!S.cash.length) return h + '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px">مفيش حركات مسجلة.</div>';
    h += secRow('آخر الحركات', S.cash.length + '');
    h += S.cash.slice(0, 40).map(function (x) {
      var isIn = x.direction === 'in';
      return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(CATAR[x.category] || x.category) +
        (x.pass_through ? ' · <span style="color:#e6b64c;font-size:10.5px">أمانة</span>' : '') + '</b>' +
        '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(day(x.on_date)) +
        (x.client_id ? ' · ' + esc(clientName(x.client_id)) : '') +
        (x.note ? ' · ' + esc(x.note) : '') + '</div></div>' +
        '<b style="font-size:12.5px;color:' + (isIn ? '#2fbf71' : '#e2564a') + '">' + (isIn ? '+' : '−') + egp(x.amount) + '</b>' +
        '</div></div>';
    }).join('');
    return h;
  }

  function ledgerForm() {
    var cats = Object.keys(CATAR).filter(function (k) { return k !== 'tax' && k !== 'client_ads'; })
      .map(function (k) { return '<option value="' + k + '">' + CATAR[k] + '</option>'; }).join('');
    return '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">الاتجاه</div>' +
      '<select data-f="l_dir" style="' + SELST + ';margin-bottom:8px">' +
      '<option value="out">خارج (مصروف)</option><option value="in">داخل (إيراد)</option></select>' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">التصنيف</div>' +
      '<select data-f="l_cat" style="' + SELST + ';margin-bottom:8px">' + cats + '</select>' +
      field('number', 'l_amount', 'المبلغ') +
      field('date', 'l_on', 'التاريخ', today()) +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">العميل (لو الحركة بتاعته)</div>' +
      '<select data-f="l_client" style="' + SELST + ';margin-bottom:8px"><option value="">—</option>' +
      S.clients.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('') + '</select>' +
      field('text', 'l_note', 'ملاحظة') +
      '<button class="btn" data-mm="save-ledger" style="width:100%">حفظ الحركة</button></div>';
  }

  function doDeposit(root) {
    if (S.busy) return;
    var cid = val(root, 'dep_client');
    var amt = Number(val(root, 'dep_amount'));
    if (!cid) { S.msg = 'اختار العميل'; paint(); return; }
    if (!(amt > 0)) { S.msg = 'اكتب مبلغ أكبر من صفر'; paint(); return; }
    S.busy = true; S.msg = '';
    db().rpc('mj_wallet_deposit', { p_client: cid, p_amount: amt, p_on: val(root, 'dep_on') || today() }).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر: ' + (r.error.message || ''); paint(); return; }
      var d = (r && r.data) || {};
      if (window.toast) { try { toast('اتسجل: رسوم ' + num(d.admin) + ' · ضريبة ' + num(d.tax) + ' · رصيد العميل ' + num(d.client_balance)); } catch (e) {} }
      load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  function saveWalSet(root) {
    if (S.busy) return;
    var cid = val(root, 'ws_client');
    if (!cid) { S.msg = 'اختار العميل'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { client_id: cid,
                admin_pct: Number(val(root, 'ws_admin') || 6),
                tax_pct: Number(val(root, 'ws_tax') || 14),
                tax_mode: val(root, 'ws_mode') || 'inside',
                tax_base: val(root, 'ws_base') || 'after_admin' };
    db().from('client_wallets').upsert(row, { onConflict: 'client_id' }).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = ''; load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  function saveLedger(root) {
    if (S.busy) return;
    var amt = Number(val(root, 'l_amount'));
    if (!(amt > 0)) { S.msg = 'اكتب مبلغ أكبر من صفر'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { direction: val(root, 'l_dir') || 'out', category: val(root, 'l_cat') || 'other',
                amount: amt, occurred_on: val(root, 'l_on') || today() };
    var cid = val(root, 'l_client'); if (cid) row.client_id = cid;
    var nt = val(root, 'l_note'); if (nt) row.note = nt;
    db().from('ledger_entries').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = ''; load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }


  /* ---------- صفحة العميل ---------- */
  function isOffice(id) {
    var c = S.clients.filter(function (x) { return x.id === id; })[0];
    return !!(c && c.is_office);
  }
  function conRow(id) { return S.con.filter(function (c) { return c.client_id === id; })[0] || null; }
  function clientInvoices(id) { return S.aging.filter(function (r) { return r.client_id === id; }); }
  /* ===== AN EXPENSE IS AN EXPENSE WHEREVER IT LANDED =====
     «المصروف» writes a `ledger_entries` row (direction=out) and «المصروفات» read only the `expenses` table, so the
     money left the account and the client page said there were no expenses — and «صافي الإدارة» never moved. Both
     are read here, in one list, with the ledger rows shaped like the expense rows so nothing downstream changes.
     A row that exists in both (an expense written to the two tables) is counted once, by amount + day + client. */
  function ledgerAsExpenses(id) {
    var led = (S.ledger || []).filter(function (r) {
      return String(r.direction || '') === 'out' && (!id || String(r.client_id || '') === String(id));
    });
    return led.map(function (r) {
      return { id: 'led-' + r.id, client_id: r.client_id, title: r.note || r.description || '',
               category: r.category || 'other', spent_on: r.entry_date || r.created_at || r.at,
               amount: Math.abs(Number(r.amount || 0)), _from: 'ledger' };
    });
  }
  function clientExpenses(id) {
    var a = S.exp.filter(function (r) { return r.client_id === id; });
    var b = ledgerAsExpenses(id);
    var seen = {};
    a.forEach(function (r) { seen[String(r.amount) + '|' + String(r.spent_on).slice(0, 10)] = 1; });
    b = b.filter(function (r) { return !seen[String(r.amount) + '|' + String(r.spent_on).slice(0, 10)]; });
    return a.concat(b).sort(function (x, y) { return String(y.spent_on || '').localeCompare(String(x.spent_on || '')); });
  }
  function clientCash(id) { return S.cash.filter(function (r) { return r.client_id === id; }); }

  function clientPage(id) {
    var c = S.clients.filter(function (x) { return x.id === id; })[0];
    if (!c) return backRow() + empty('العميل مش موجود', 'جرّب تحديث الحسابات.');
    var con = conRow(id);
    var inv = clientInvoices(id);
    var exp = clientExpenses(id);
    var cash = clientCash(id);
    var invoiced = inv.reduce(function (n, r) { return n + Number(r.total || 0); }, 0);
    var collected = inv.reduce(function (n, r) { return n + Number(r.paid_amount || 0); }, 0);
    var rest = inv.reduce(function (n, r) { return n + Number(r.rest || 0); }, 0);
    var late = inv.filter(function (r) { return r.bucket && r.bucket !== 'closed' && r.bucket !== 'due' && r.bucket !== 'no_due'; })
      .reduce(function (n, r) { return n + Number(r.rest || 0); }, 0);
    /* الأرقام من الشهر نفسه مش من التعاقد: ديسمبر عند دريم تجديد (٥٪) مش ٢٠٪ */
    var curMk = monthStart();
    var mrow = S.cm.filter(function (r) {
      return r.client_id === id && String(r.month).slice(0, 10) === curMk;
    })[0] || null;
    var comm = mrow ? Number(mrow.commission || 0)
                    : (con ? Math.round(Number(con.monthly_fee || 0)
                        * (Number(con.ops_pct || 0) + Number(con.sales_pct || 0))) / 100 : 0);
    var effSales = mrow ? Number(mrow.effective_sales_pct || 0)
                        : (con ? Number(con.sales_pct || 0) : 0);
    var isRenewal = mrow ? !!mrow.is_renewal : false;
    /* what went out on this client comes off the management net, or the number is not a net at all */
    var spent = exp.reduce(function (n, r) { return n + Math.abs(Number(r.amount || 0)); }, 0);
    var netFee = Number(con ? con.monthly_fee : 0) - comm - spent;

    var h = '<button data-mm="back-client" style="display:flex;align-items:center;gap:6px;background:none;border:0;color:#93a8c2;font:inherit;font-size:12.5px;padding:4px 2px 10px;cursor:pointer">‹ الحسابات</button>';
    /* رسالة الخطأ لازم تبان هنا كمان — كانت بتتعرض في التابات بس،
       فأي فشل في صفحة العميل كان بيعدّي في صمت */
    if (S.msg) h += '<div style="margin:0 0 10px;padding:9px 10px;border-radius:10px;background:rgba(226,86,74,.14);border:1px solid rgba(226,86,74,.45);color:#ffb3ab;font-size:12px">' + esc(S.msg) + '</div>';

    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="display:flex;align-items:center;gap:10px">' +
      '<div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(150deg,#e6b64c,#c9932c);color:#0b1f3a;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px">' +
      esc(String(c.name || '?').trim().charAt(0)) + '</div>' +
      '<div style="flex:1;min-width:0"><b style="font-size:14.5px">' + esc(c.name) + '</b>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:2px">' + esc(c.status || '') +
      (isOffice(id) ? ' · حساب المكتب' : '') + '</div></div></div>' +
      (con ? '<div style="display:flex;gap:12px;margin-top:10px;font-size:11px;color:#93a8c2;flex-wrap:wrap">' +
        '<span>إدارة ' + egp(con.monthly_fee) + '/شهر</span>' +
        '<span>سيلز ' + num(effSales) + '٪' + (isRenewal ? ' <b style="color:#e6b64c">(تجديد)</b>' : ' <span style="opacity:.7">(أول شهر)</span>') + '</span>' +
        '<span>أوبريشن ' + num(con.ops_pct) + '٪</span>' +
        '<span>عمولة ' + egp(comm) + '</span>' +
        '<span>ضريبة إدارة ' + (con.mgmt_tax_on ? num(con.mgmt_tax_pct) + '٪' : 'لأ') + '</span>' +
        '<span>من ' + esc(day(con.starts_on)) + (con.ends_on ? ' لحد ' + esc(day(con.ends_on)) : '') + '</span></div>'
        : '<div style="margin-top:8px;font-size:11.5px;color:#e6b64c">مفيش تعاقد مسجل للعميل ده</div>') +
      '</div>';

    h += '<div class="card" style="margin:0 0 10px">' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap">' +
      '<div><div style="font-size:10px;color:#93a8c2">مفوتر</div><b style="font-size:13px">' + egp(invoiced) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">اتحصل</div><b style="font-size:13px;color:#2fbf71">' + egp(collected) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">متبقي</div><b style="font-size:13px">' + egp(rest) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">متأخر</div><b style="font-size:13px;color:' + (late > 0 ? '#e2564a' : '#93a8c2') + '">' + egp(late) + '</b></div>' +
      '<div><div style="font-size:10px;color:#93a8c2">صافي الإدارة</div><b style="font-size:13px">' + egp(netFee) + '</b></div>' +
      '</div></div>';

    /* الأزرار */
    var acts = [['inv', '+ فاتورة'], ['exp', '+ مصروف'], ['pay', 'تحصيل'], ['edit', 'تعديل البيانات']];
    h += '<div style="display:flex;gap:6px;margin:0 0 10px;flex-wrap:wrap">' + acts.map(function (a) {
      var on = S.cform === a[0];
      return '<button data-mm="cform" data-id="' + a[0] + '" style="flex:1;min-width:44%;padding:9px 6px;border-radius:10px;font:inherit;font-size:12px;cursor:pointer;border:1px solid ' +
        (on ? 'rgba(230,182,76,.55)' : 'rgba(255,255,255,.12)') + ';background:' + (on ? 'rgba(230,182,76,.16)' : 'rgba(255,255,255,.04)') +
        ';color:' + (on ? '#e6b64c' : '#dfe9f6') + '">' + esc(a[1]) + '</button>';
    }).join('') + '</div>';

    if (S.cform === 'inv') {
      h += '<div class="card" style="margin:0 0 10px">' +
        field('text', 'ci_title', 'البند (إدارة / إعلانات / تصميم / غيرها)', '', 'إدارة شهر ديسمبر') +
        field('number', 'ci_amount', 'المبلغ', '', '18000') +
        field('date', 'ci_on', 'التاريخ', today()) +
        '<div style="font-size:10.5px;color:#93a8c2;margin:-2px 0 8px">دي فاتورة زيادة. الإدارة الشهرية بتتولد لوحدها من التعاقد.</div>' +
        '<button class="btn" data-mm="save-cinv" style="width:100%">حفظ الفاتورة</button></div>';
    }
    if (S.cform === 'exp') {
      h += '<div class="card" style="margin:0 0 10px">' +
        field('text', 'ce_title', 'على إيه', '', 'تصوير ريلز') +
        field('number', 'ce_amount', 'المبلغ', '', '500') +
        '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">النوع</div>' +
        '<select data-f="ce_cat" style="' + SELST + ';margin-bottom:8px">' +
        '<option value="client_ads">إعلانات العميل</option><option value="daily">يومية</option>' +
        '<option value="misc">نثريات</option><option value="other">تاني</option></select>' +
        field('date', 'ce_on', 'التاريخ', today()) +
        '<button class="btn" data-mm="save-cexp" style="width:100%">حفظ المصروف</button></div>';
    }
    if (S.cform === 'pay') {
      var openInv = inv.filter(function (r) { return r.bucket !== 'closed' && Number(r.rest || 0) > 0; });
      if (!openInv.length) {
        h += '<div class="card" style="margin:0 0 10px"><div style="font-size:12px;color:#93a8c2">مفيش فواتير مفتوحة على العميل ده. اعمل فاتورة الأول.</div></div>';
      } else {
        h += '<div class="card" style="margin:0 0 10px">' +
          '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">الفاتورة</div>' +
          '<select data-f="cp_inv" style="' + SELST + ';margin-bottom:8px">' + openInv.map(function (r) {
            return '<option value="' + esc(r.id) + '">' + esc(r.number || 'فاتورة') + ' · باقي ' + num(r.rest) + '</option>';
          }).join('') + '</select>' +
          field('number', 'cp_amount', 'المبلغ المحصّل', '', '500') +
          '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">الطريقة</div>' +
          '<select data-f="cp_method" style="' + SELST + ';margin-bottom:8px">' +
          '<option value="cash">كاش</option><option value="bank">تحويل بنكي</option>' +
          '<option value="instapay">إنستاباي</option><option value="cheque">شيك</option></select>' +
          field('date', 'cp_on', 'التاريخ', today()) +
          '<button class="btn" data-mm="save-cpay" style="width:100%">سجّل التحصيل</button></div>';
      }
    }
    if (S.cform === 'edit') {
      var ppl = '<option value="">—</option>' + S.emp.filter(function (e) { return e.kind === 'human'; }).map(function (e) {
        return '<option value="' + esc(e.id) + '"' + (con && con.sales_person_id === e.id ? ' selected' : '') + '>' + esc(e.name) + '</option>';
      }).join('');
      h += '<div class="card" style="margin:0 0 10px">' +
        field('number', 'ce_fee', 'الإدارة الشهرية (مثال: 18000)', con ? String(con.monthly_fee) : '') +
        field('date', 'ce_start', 'أول شهر للعميل (مثال: 2026-11-01)', con && con.starts_on ? String(con.starts_on).slice(0, 10) : '') +
        '<div style="font-size:10.5px;color:#93a8c2;margin:-4px 0 8px">ده اللي بيحدد الشهر الأول من التجديد. لو غلط، العمولة تتغير.</div>' +
        field('number', 'ce_sales', 'نسبة السيلز في الشهر الأول ٪ (مثال: 20)', con ? String(con.sales_pct) : '10') +
        field('number', 'ce_ops', 'نسبة الأوبريشن ٪ (ثابتة كل شهر — مثال: 10)', con ? String(con.ops_pct) : '10') +
        field('number', 'ce_renewal', 'نسبة السيلز من الشهر التاني ٪ (افتراضي 5)', con ? String(con.renewal_sales_pct) : '5') +
        '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">مين جاب العميل (بياخد عمولة السيلز)</div>' +
        '<select data-f="ce_person" style="' + SELST + ';margin-bottom:8px">' + ppl + '</select>' +
        '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">فاتورة إلكترونية؟</div>' +
        '<select data-f="ce_tax" style="' + SELST + ';margin-bottom:8px">' +
        '<option value="0"' + (con && con.mgmt_tax_on ? '' : ' selected') + '>لأ</option>' +
        '<option value="1"' + (con && con.mgmt_tax_on ? ' selected' : '') + '>أيوه — ١٤٪ بتتضاف</option></select>' +
        field('date', 'ce_ends', 'نهاية العقد (فاضي = مفتوح)', con && con.ends_on ? String(con.ends_on).slice(0, 10) : '') +
        '<button class="btn" data-mm="save-cedit" style="width:100%">حفظ التعديل</button></div>';
    }

    /* الفواتير */
    h += secRow('الفواتير', inv.length ? inv.length + '' : '');
    if (!inv.length) h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش فواتير على العميل ده.</div>';
    else h += inv.slice(0, 24).map(function (r) {
      var dead = !!r.voided_at;
      var canVoid = !dead && Number(r.paid_amount || 0) === 0;
      return '<div class="card" style="margin:0 0 6px' + (dead ? ';opacity:.6' : '') + '"><div style="display:flex;align-items:center;gap:8px">' +
        '<div data-mm="inv-open" data-id="' + esc(r.id) + '" style="flex:1;min-width:0;cursor:pointer"><b style="font-size:12.5px' + (dead ? ';text-decoration:line-through' : '') + '">' + esc(r.number || 'فاتورة') + '</b>' +
        '<div style="font-size:11px;color:#93a8c2">' + esc(day(r.issue_date)) +
        (dead ? ' · <span style="color:#e2564a">ملغية</span>' :
          (r.bucket && r.bucket !== 'closed' && r.bucket !== 'due' && r.bucket !== 'no_due' ? ' · متأخر ' + num(r.days_late) + ' يوم' : '')) + '</div></div>' +
        '<div style="text-align:left"><b style="font-size:12.5px' + (dead ? ';text-decoration:line-through' : '') + '">' + egp(r.total) + '</b>' +
        '<div style="font-size:10.5px;color:#93a8c2">' + (dead ? '—' : (Number(r.rest || 0) > 0 ? 'باقي ' + num(r.rest) : 'خلصت')) + '</div></div>' +
        (canVoid ? '<button data-mm="void-inv" data-id="' + esc(r.id) + '" style="border:1px solid rgba(226,86,74,.45);background:rgba(226,86,74,.12);color:#e2564a;border-radius:9px;padding:6px 9px;font:inherit;font-size:11px;cursor:pointer">إلغاء</button>' : '') +
        (!dead && Number(r.paid_amount || 0) === 0 && String(r.status || '') === 'draft'
          ? '<button data-mm="del-inv" data-id="' + esc(r.id) + '" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:11px;cursor:pointer">حذف</button>' : '') +
        '</div></div>';
    }).join('');

    /* ===== AN INVOICE IS A THING YOU CAN OPEN =====
       The row was a label: «إلغاء» beside it was a status badge, not a button, and tapping the row did nothing.
       Tapping a row now opens it, and the actions live inside it where they belong. */
    if (S.openInv && inv.some(function (x) { return String(x.id) === String(S.openInv); })) {
      var iv = inv.filter(function (x) { return String(x.id) === String(S.openInv); })[0];
      var deadNow = String(iv.status || '') === 'cancelled' || String(iv.status || '') === 'void';
      h += '<div class="card" style="margin:0 0 10px;border-color:rgba(230,182,76,.45)">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<b style="font-size:13px">' + esc(iv.number || 'فاتورة') + '</b>' +
        '<button data-mm="inv-open" data-id="" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:12px;cursor:pointer">إغلاق ✕</button></div>' +
        row2('الإجمالي', egp(iv.total)) + row2('مدفوع', egp(iv.paid_amount)) + row2('متبقي', egp(iv.rest)) +
        row2('الحالة', deadNow ? 'ملغية' : (String(iv.status || '—'))) +
        row2('تاريخ الإصدار', day(iv.issue_date)) +
        (deadNow ? '' : '<button data-mm="void-inv" data-id="' + esc(iv.id) + '" style="width:100%;min-height:42px;margin-top:10px;border-radius:12px;border:1px solid rgba(226,86,74,.5);background:rgba(226,86,74,.12);color:#e2564a;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer">إلغاء الفاتورة</button>') +
        '</div>';
    }

    /* المصروفات */
    h += secRow('المصروفات', exp.length ? exp.length + '' : '');
    if (!exp.length) h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش مصروفات على العميل ده.</div>';
    else h += exp.slice(0, 20).map(function (r) {
      return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(r.title || (CAT[r.category] || CAT.other).ar) + '</b>' +
        '<div style="font-size:11px;color:#93a8c2">' + esc((CAT[r.category] || CAT.other).ar) + ' · ' + esc(day(r.spent_on)) + '</div></div>' +
        '<b style="font-size:12.5px;color:#e2564a">' + egp(r.amount) + '</b></div></div>';
    }).join('');

    /* التحصيلات */
    var myInvIds = inv.map(function (r) { return r.id; });
    var pays = S.pays.filter(function (x) { return myInvIds.indexOf(x.invoice_id) >= 0; });
    if (pays.length) {
      h += secRow('التحصيلات', pays.length + '');
      h += pays.slice(0, 20).map(function (x) {
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + egp(x.amount) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">' + esc(day(x.paid_on)) + ' · ' + esc(x.method || '') + '</div></div>' +
          '<button data-mm="del-pay" data-id="' + esc(x.id) + '" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:11px;cursor:pointer">حذف</button>' +
          '</div></div>';
      }).join('');
    }

    /* الحركات */
    h += secRow('الحركات', cash.length ? cash.length + '' : '');
    if (!cash.length) h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش حركات على العميل ده.</div>';
    else h += cash.slice(0, 24).map(function (r) {
      var isIn = r.direction === 'in';
      return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
        '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(CATAR[r.category] || r.category) +
        (r.pass_through ? ' · <span style="color:#e6b64c;font-size:10.5px">أمانة</span>' : '') + '</b>' +
        '<div style="font-size:11px;color:#93a8c2">' + esc(day(r.on_date)) + (r.note ? ' · ' + esc(r.note) : '') + '</div></div>' +
        '<b style="font-size:12.5px;color:' + (isIn ? '#2fbf71' : '#e2564a') + '">' + (isIn ? '+' : '−') + egp(r.amount) + '</b>' +
        (r.src === 'ledger' ? '<button data-mm="del-led" data-id="' + esc(r.ref) + '" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:11px;cursor:pointer">حذف</button>' : '') +
        '</div></div>';
    }).join('');

    return h;
  }

  function delInvoice(id) {
    if (S.busy || !id) return;
    return askConfirm('حذف الفاتورة نهائيًا؟', 'احذف الفاتورة').then(function (ok) {
      if (!ok) return;
      S.busy = true; S.msg = '';
      db().from('invoice_items').delete().eq('invoice_id', id).then(function () {
        db().from('invoices').delete().eq('id', id).then(function (r) {
          S.busy = false;
          if (r && r.error) { S.msg = 'مش قادر أحذف الفاتورة: ' + (r.error.message || ''); paint(); return; }
          load(true).then(paint);
        }, function (e) { S.busy = false; S.msg = 'مش قادر أحذف الفاتورة: ' + ((e && e.message) || ''); paint(); });
      });
    });
  }

  /* ===== A CONFIRM THAT WORKS IN AN INSTALLED APP =====
     `window.confirm` is suppressed in a home-screen app (iOS standalone in particular): it returns false without
     ever showing a dialog, so «حذف» did nothing at all and said nothing. This draws its own small sheet and answers
     with a promise, so the same code path works in the browser and on the phone. */
  function askConfirm(msg, okLabel) {
    return new Promise(function (resolve) {
      var wrap = document.createElement('div');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;' +
        'background:rgba(6,10,16,.66);padding:18px;direction:rtl';
      wrap.innerHTML = '<div style="width:100%;max-width:340px;background:#101a26;border:1px solid rgba(230,182,76,.4);' +
        'border-radius:16px;padding:16px">' +
        '<div style="font-size:13.5px;line-height:1.9;color:#e7eef7;margin-bottom:14px">' + esc(msg) + '</div>' +
        '<div style="display:flex;gap:8px">' +
        '<button data-ask="no" style="flex:1;min-height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.14);' +
        'background:transparent;color:#b9c8da;font:inherit;font-weight:700;cursor:pointer">إلغاء</button>' +
        '<button data-ask="yes" style="flex:1;min-height:42px;border-radius:12px;border:0;' +
        'background:#b3261e;color:#fff;font:inherit;font-weight:800;cursor:pointer">' + esc(okLabel || 'احذف') + '</button>' +
        '</div></div>';
      document.body.appendChild(wrap);
      wrap.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-ask]') : null;
        if (!b) return;
        var yes = b.getAttribute('data-ask') === 'yes';
        try { wrap.remove(); } catch (e) { wrap.parentNode && wrap.parentNode.removeChild(wrap); }
        resolve(yes);
      });
    });
  }

  function delPayment(id) {
    if (S.busy || !id) return;
    return askConfirm('حذف التحصيل؟ الفاتورة هترجع مفتوحة.', 'احذف التحصيل').then(function (ok) {
      if (!ok) return;
      S.busy = true; S.msg = '';
      db().from('payments').delete().eq('id', id).then(function (r) {
        S.busy = false;
        if (r && r.error) { S.msg = 'مش قادر أحذف التحصيل: ' + (r.error.message || ''); paint(); return; }
        load(true).then(paint);
      }, function (e) { S.busy = false; S.msg = 'مش قادر أحذف التحصيل: ' + ((e && e.message) || ''); paint(); });
    });
  }

  function delLedger(id) {
    if (S.busy || !id) return;
    return askConfirm('حذف الحركة؟', 'احذف الحركة').then(function (ok) {
      if (!ok) return;
      S.busy = true; S.msg = '';
      db().from('ledger_entries').delete().eq('id', id).then(function (r) {
        S.busy = false;
        if (r && r.error) { S.msg = 'مش قادر أحذف الحركة: ' + (r.error.message || ''); paint(); return; }
        load(true).then(paint);
      }, function (e) { S.busy = false; S.msg = 'مش قادر أحذف الحركة: ' + ((e && e.message) || ''); paint(); });
    });
  }

  /* one labelled figure in the invoice details */
  function row2(label, value) {
    return '<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;font-size:12px;border-bottom:1px solid rgba(255,255,255,.05)">' +
      '<span style="color:#93a8c2">' + esc(label) + '</span><b>' + esc(String(value == null ? '—' : value)) + '</b></div>';
  }
  function voidInvoice(id) {
    if (S.busy || !id) return;
    /* `window.prompt` is suppressed in an installed app exactly like `confirm`: the reason can never be typed, and
       the call still went through with an empty one. The sheet asks, and says what cancelling does. */
    return askConfirm('إلغاء الفاتورة؟ الحالة بتبقى «ملغية» والأرقام بتتحدث.', 'الغِ الفاتورة').then(function (ok) {
      if (!ok) return;
      S.busy = true; S.msg = '';
      db().rpc('mj_void_invoice', { p_invoice: id, p_reason: null }).then(function (r) {
        S.busy = false;
        if (r && r.error) { S.msg = 'مش قادر ألغي الفاتورة: ' + (r.error.message || ''); paint(); return; }
        if (window.toast) { try { toast('الفاتورة اتلغت'); } catch (e) {} }
        load(true).then(paint);
      }, function (e) { S.busy = false; S.msg = 'مش قادر ألغي الفاتورة: ' + ((e && e.message) || ''); paint(); });
    });
  }

  function saveClientInvoice(id, root) {
    if (S.busy) return;
    var title = val(root, 'ci_title'), amount = Number(val(root, 'ci_amount'));
    if (!title) { S.msg = 'اكتب البند'; paint(); return; }
    if (!(amount > 0)) { S.msg = 'اكتب مبلغ أكبر من صفر'; paint(); return; }
    S.busy = true; S.msg = '';
    var on = val(root, 'ci_on') || today();
    var c = db();

    /* المسار الأساسي: الدالة mj_client_invoice (بتكتب الفاتورة وبندها وسجل العميل).
       لو الدالة لسه مش متنفذة على الداتابيز، بنكتب الفاتورة وبندها مباشرة —
       عشان الزرار ما يبقاش شكله شغال وهو مش بيعمل حاجة. */
    c.rpc('mj_client_invoice', { p_client: id, p_title: title, p_amount: amount, p_on: on })
      .then(function (r) {
        var err = r && r.error;
        if (!err) {
          S.busy = false; S.cform = ''; S.msg = '';
          if (window.toast) { try { toast('الفاتورة اتحفظت'); } catch (e) {} }
          load(true).then(paint);
          return;
        }
        var missing = (err.code === 'PGRST202') || /could not find the function/i.test(err.message || '');
        if (!missing) {
          S.busy = false;
          S.msg = 'مقدرتش أحفظ الفاتورة: ' + (err.message || 'سبب غير معروف');
          paint(); return;
        }
        /* المسار الاحتياطي: كتابة مباشرة */
        /* id صريح uuid: عمود invoices.id نوعه uuid، وأي بادئة نصية زي inv- بترفض من السيرفر */
        c.from('invoices').insert({ id: uuid(), client_id: id, issue_date: on, due_date: on, status: 'draft', tax_rate: 0 })
          .select('id').single().then(function (ins) {
            if (ins && ins.error) {
              S.busy = false;
              S.msg = 'مقدرتش أحفظ الفاتورة: ' + (ins.error.message || '');
              paint(); return;
            }
            var invId = (ins && ins.data && ins.data.id) || null;
            if (!invId) {
              S.busy = false; S.msg = 'الفاتورة اتكتبت بس مش راجعة بالـid'; paint(); return;
            }
            c.from('invoice_items').insert({ invoice_id: invId, service_code: 'MANUAL', description: title, quantity: 1, unit_price: amount, position: 0 })
              .then(function (it) {
                S.busy = false;
                if (it && it.error) {
                  S.msg = 'الفاتورة اتكتبت والبند فشل: ' + (it.error.message || '');
                  paint(); return;
                }
                S.cform = ''; S.msg = '';
                if (window.toast) { try { toast('الفاتورة اتحفظت'); } catch (e) {} }
                load(true).then(paint);
              }, function (e2) {
                S.busy = false; S.msg = 'البند فشل: ' + ((e2 && e2.message) || ''); paint();
              });
          }, function (e3) {
            S.busy = false; S.msg = 'مقدرتش أحفظ الفاتورة: ' + ((e3 && e3.message) || ''); paint();
          });
      }, function (e) {
        S.busy = false; S.msg = 'مقدرتش أحفظ الفاتورة: ' + ((e && e.message) || ''); paint();
      });
  }

  function saveClientExpense(id, root) {
    if (S.busy) return;
    var amount = Number(val(root, 'ce_amount'));
    if (!(amount > 0)) { S.msg = 'اكتب مبلغ أكبر من صفر'; paint(); return; }
    S.busy = true; S.msg = '';
    var row = { client_id: id, direction: 'out', category: val(root, 'ce_cat') || 'other',
                amount: amount, occurred_on: val(root, 'ce_on') || today() };
    var t = val(root, 'ce_title'); if (t) row.note = t;
    db().from('ledger_entries').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر: ' + (r.error.message || ''); paint(); return; }
      S.cform = ''; load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  function saveClientPayment(id, root) {
    if (S.busy) return;
    var inv = val(root, 'cp_inv'), amount = Number(val(root, 'cp_amount'));
    if (!inv) { S.msg = 'اختار الفاتورة'; paint(); return; }
    if (!(amount > 0)) { S.msg = 'اكتب مبلغ أكبر من صفر'; paint(); return; }
    S.busy = true; S.msg = '';
    db().rpc('mj_client_payment', { p_invoice: inv, p_amount: amount,
      p_method: val(root, 'cp_method') || 'cash', p_on: val(root, 'cp_on') || today() }).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر: ' + (r.error.message || ''); paint(); return; }
      S.cform = '';
      if (window.toast) { try { toast('التحصيل اتسجل'); } catch (e) {} }
      load(true).then(paint);
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }

  function saveClientEdit(id, root) {
    if (S.busy) return;
    var con = conRow(id);
    if (!con) { S.msg = 'مفيش تعاقد يتعدل'; paint(); return; }
    var fee = Number(val(root, 'ce_fee'));
    if (!(fee >= 0)) { S.msg = 'اكتب الإدارة الشهرية'; paint(); return; }
    S.busy = true; S.msg = '';
    var patch = { monthly_fee: fee,
                  sales_pct: Number(val(root, 'ce_sales') || 0),
                  ops_pct: Number(val(root, 'ce_ops') || 0),
                  renewal_sales_pct: Number(val(root, 'ce_renewal') || 5),
                  mgmt_tax_on: val(root, 'ce_tax') === '1' };
    var ends = val(root, 'ce_ends'); patch.ends_on = ends || null;
    var st = val(root, 'ce_start'); if (st) patch.starts_on = st;
    var sp = val(root, 'ce_person'); patch.sales_person_id = sp || null;
    db().from('client_contracts').update(patch).eq('id', con.id).then(function (r) {
      if (r && r.error) {
        S.busy = false;
        S.msg = (r.error.code === '23514') ? 'النسب عدّت السقف المسجل للتعاقد.' : 'مش قادر: ' + (r.error.message || '');
        paint(); return;
      }
      db().from('clients').update({ fee: fee }).eq('id', id).then(function () {
        S.busy = false; S.cform = ''; load(true).then(paint);
      });
    }, function (e) { S.busy = false; S.msg = 'مش قادر: ' + ((e && e.message) || ''); paint(); });
  }


  /* ---------- المرتبات: نفس بند المصروف المتكرر، بس مفلتر ---------- */
  function salaryItems() { return S.items.filter(function (x) { return x.kind === 'salary'; }); }
  function empOf(id) { var e = S.emp.filter(function (x) { return x.id === id; })[0]; return e || null; }

  function salView() {
    var m = monthStart();
    var mk = m.slice(0, 7);
    var items = salaryItems();
    var ids = items.map(function (x) { return x.id; });
    var mine = S.inst.filter(function (x) { return ids.indexOf(x.item_id) >= 0; });
    var monthInst = mine.filter(function (x) { return String(x.period).slice(0, 10) === m; });
    var total = monthInst.reduce(function (n, x) { return n + Number(x.amount || 0); }, 0);
    var paid = monthInst.filter(function (x) { return x.status === 'paid'; })
      .reduce(function (n, x) { return n + Number(x.amount || 0); }, 0);
    var open = monthInst.filter(function (x) { return x.status === 'due'; });

    var h = '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11.5px;color:#93a8c2">مرتبات ' + esc(mon(m)) + '</div>' +
      '<div style="font-size:26px;font-weight:800">' + egp(total) + '</div>' +
      '<div style="font-size:11px;color:#93a8c2;margin-top:4px">اتدفع ' + egp(paid) + ' · مستحق ' + egp(total - paid) + '</div>' +
      '<button class="btn" data-mm="gen" style="margin-top:10px;width:100%;background:rgba(255,255,255,.06);color:#dfe9f6;border:1px solid rgba(255,255,255,.14)">ولّد صفوف الشهر</button>' +
      '</div>';

    if (!items.length) {
      h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش مرتبات مسجلة. ضيف مرتب كل واحد مرة واحدة، والشهر بيتولد لوحده.</div>';
    }

    /* المستحق */
    if (open.length) {
      h += secRow('مستحق الشهر', open.length + '');
      h += open.map(function (x) {
        var it = itemOf(x.item_id) || {};
        var e = it.employee_id ? empOf(it.employee_id) : null;
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(e ? e.name : (it.name || 'مرتب')) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">' + esc(it.name || '') + ' · ' + esc(mon(x.period)) + '</div></div>' +
          '<b style="font-size:12.5px">' + egp(x.amount) + '</b>' +
          '<button data-mm="pay" data-id="' + esc(x.id) + '" style="border:1px solid rgba(47,191,113,.5);background:rgba(47,191,113,.14);color:#2fbf71;border-radius:9px;padding:6px 10px;font:inherit;font-size:11.5px;cursor:pointer">اتدفع</button>' +
          '</div></div>';
      }).join('');
    } else if (items.length) {
      h += '<div style="font-size:11.5px;color:#93a8c2;margin:0 2px 8px">مفيش مرتبات مستحقة الشهر ده.</div>';
    }

    /* المدفوع */
    var paidRows = mine.filter(function (x) { return x.status === 'paid' && String(x.paid_on || '').slice(0, 7) === mk; });
    if (paidRows.length) {
      h += secRow('اتدفع الشهر ده', paidRows.length + '');
      h += paidRows.map(function (x) {
        var it = itemOf(x.item_id) || {};
        var e = it.employee_id ? empOf(it.employee_id) : null;
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(e ? e.name : (it.name || 'مرتب')) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">اتدفع ' + esc(day(x.paid_on)) + '</div></div>' +
          '<b style="font-size:12.5px;color:#2fbf71">' + egp(x.amount) + '</b>' +
          '<button data-mm="unpay" data-id="' + esc(x.id) + '" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:11px;cursor:pointer">رجّع</button>' +
          '</div></div>';
      }).join('');
    }

    /* البنود */
    h += secRow('المرتبات المسجلة', items.length ? items.length + '' : '');
    h += '<button class="btn" data-mm="form" data-id="sal" style="width:100%;margin:0 0 8px">' +
      (S.form === 'sal' ? 'إلغاء' : '＋ مرتب موظف') + '</button>';
    if (S.form === 'sal') h += salaryForm();
    if (items.length) {
      h += items.map(function (x) {
        var e = x.employee_id ? empOf(x.employee_id) : null;
        return '<div class="card" style="margin:0 0 6px"><div style="display:flex;align-items:center;gap:8px">' +
          '<div style="flex:1;min-width:0"><b style="font-size:12.5px">' + esc(e ? e.name : x.name) + '</b>' +
          '<div style="font-size:11px;color:#93a8c2">شهري · يوم ' + esc(x.due_day || 1) + (x.active ? '' : ' · موقوف') + '</div></div>' +
          '<b style="font-size:12.5px">' + egp(x.amount) + '</b>' +
          '<button data-mm="toggle-item" data-id="' + esc(x.id) + '" style="border:0;background:none;color:#93a8c2;font:inherit;font-size:11px;cursor:pointer">' + (x.active ? 'وقّف' : 'رجّع') + '</button>' +
          '</div></div>';
      }).join('');
    }
    return h;
  }

  function salaryForm() {
    var humans = S.emp.filter(function (e) { return e.kind === 'human'; });
    if (!humans.length) return '<div class="card" style="margin:0 0 10px"><div style="font-size:12px;color:#93a8c2">مفيش موظفين حقيقيين في القايمة.</div></div>';
    return '<div class="card" style="margin:0 0 10px">' +
      '<div style="font-size:11px;color:#93a8c2;margin-bottom:4px">الموظف</div>' +
      '<select data-f="sl_emp" style="' + SELST + ';margin-bottom:8px">' + humans.map(function (e) {
        return '<option value="' + esc(e.id) + '">' + esc(e.name) + '</option>';
      }).join('') + '</select>' +
      field('number', 'sl_amount', 'المرتب الشهري') +
      field('number', 'sl_day', 'يوم الاستحقاق (1-28)', '1') +
      field('date', 'sl_start', 'من شهر', today()) +
      '<button class="btn" data-mm="save-sal" style="width:100%">حفظ المرتب</button>' +
      '<div style="font-size:10.5px;color:#93a8c2;margin-top:6px">بيدخل في صافي الشهر كمصروف استحقاق، ويتحسب مرة واحدة كل شهر.</div></div>';
  }

  function saveSalary(root) {
    if (S.busy) return;
    var emp = val(root, 'sl_emp');
    var amount = Number(val(root, 'sl_amount'));
    if (!emp) { S.msg = 'اختار الموظف'; paint(); return; }
    if (!(amount > 0)) { S.msg = 'اكتب المرتب'; paint(); return; }
    var e = empOf(emp) || {};
    S.busy = true; S.msg = '';
    var row = { kind: 'salary', name: 'مرتب ' + (e.name || ''), amount: amount,
                employee_id: emp, cycle: 'monthly', active: true };
    var d = Number(val(root, 'sl_day')); if (d >= 1 && d <= 28) row.due_day = d;
    var st = val(root, 'sl_start'); if (st) row.starts_on = st;
    db().from('expense_items').insert(row).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = 'مش قادر أحفظ: ' + (r.error.message || ''); paint(); return; }
      S.form = ''; load(true).then(paint);
    }, function (e2) { S.busy = false; S.msg = 'مش قادر: ' + ((e2 && e2.message) || ''); paint(); });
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
    if (a === 'tab') { S.tab = id; S.form = ''; S.open = ''; S.cform = ''; S.msg = ''; paint(); return; }
    if (a === 'form') { S.form = (S.form === id) ? '' : id; S.msg = ''; paint(); return; }
    if (a === 'open-client') { S.open = id; S.cform = ''; S.msg = ''; paint(); return; }
    if (a === 'back-client') { S.open = ''; S.cform = ''; S.msg = ''; paint(); return; }
    if (a === 'cform') { S.cform = (S.cform === id) ? '' : id; S.msg = ''; paint(); return; }
    if (a === 'void-inv') { voidInvoice(id); return; }
    if (a === 'inv-open') { S.openInv = id ? (String(S.openInv || '') === String(id) ? '' : id) : ''; paint(); return; }
    if (a === 'del-inv') { delInvoice(id); return; }
    if (a === 'del-pay') { delPayment(id); return; }
    if (a === 'del-led') { delLedger(id); return; }
    if (a === 'save-sal') { saveSalary(root); return; }
    if (a === 'save-cinv') { saveClientInvoice(S.open, root); return; }
    if (a === 'save-cexp') { saveClientExpense(S.open, root); return; }
    if (a === 'save-cpay') { saveClientPayment(S.open, root); return; }
    if (a === 'save-cedit') { saveClientEdit(S.open, root); return; }
    if (a === 'save-client') { saveNewClient(root); return; }
    if (a === 'do-deposit') { doDeposit(root); return; }
    if (a === 'save-walset') { saveWalSet(root); return; }
    if (a === 'save-ledger') { saveLedger(root); return; }
    if (a === 'gen') { genMonth(); return; }
    if (a === 'pay') { markPaid(id, true); return; }
    if (a === 'unpay') { markPaid(id, false); return; }
    if (a === 'save-item') { saveItem(root); return; }
    if (a === 'toggle-item') { toggleItem(id); return; }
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
      if (S.open) { S.open = ''; S.cform = ''; return true; }
      if (S.form) { S.form = ''; return true; }
      if (S.cform) { S.cform = ''; return true; }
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
