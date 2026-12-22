/* ==========================================================================
   MJ_DOCS — قسم المستندات: عقد · عرض سعر · خطة تشغيل · باير بروبوزال · خطة إعلانات
   --------------------------------------------------------------------------
   ملف مستقل زي mj-money.js — مش بيلمس الباندل ومش بيغيّر أي شاشة موجودة.

   التوصيل (٥ سطور في app-409b1df8.js + سطرين في index.html):
     1) MENU_TITLE:  docs:'المستندات'
     2) MENU (جروب «الفلوس» أو «العملاء»): { k:'docs', l:'المستندات', s:'…', go:'section', ic:'▤', cap:'money' }
     3) renderDrawer: else if (drTab === 'docs'){ … MJ_DOCS.render()/mount()/ensure() }
     4) drawerUp: if (drTab === 'docs' && MJ_DOCS.back()) return true;
     5) index.html: <link rel="stylesheet" href="mj-docs.css"> و <script defer src="mj-docs.js">

   المصادر (كلها حقيقية، مفيش رقم مكتوب بالإيد):
     - العميل      → جدول clients
     - الأتعاب     → client_contracts.monthly_fee (مش clients.fee)
     - عرض السعر   → pricing-engine.js (MAJAAL_PRICING.priceQuote)
     - الصور       → bucket «office-files» بروابط موقّعة وقت الفتح
   ========================================================================== */
(function () {
  'use strict';
  if (window.MJ_DOCS) return;

  var SB_URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var SB_KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';
  var BUCKET = 'office-files';
  var LS_AGENCY = 'mjaal_docs_agency';   // بيانات الوكالة القانونية: تُكتب مرة وتُحفظ على الجهاز
  var LS_LAST = 'mjaal_docs_last';

  /* صور من شغل المكتب الحقيقي — مساراتها في bucket office-files */
  var ART = [
    { k: 'square1', p: '0b74231c-b3a3-4c8a-a0dc-4840faf13c59/majaal_square_1_fix-890718b7.png', c: 'هوية سوشيال — مجال' },
    { k: 'square2', p: '0b74231c-b3a3-4c8a-a0dc-4840faf13c59/majaal_square_2_new_fixed-225d5400.png', c: 'حملة حضور — مجال' },
    { k: 'services', p: '0b74231c-b3a3-4c8a-a0dc-4840faf13c59/majaal_services_square.png', c: 'كارت خدمات' },
    { k: 'people', p: '0b74231c-b3a3-4c8a-a0dc-4840faf13c59/majaal_people_square-24cdfa33.png', c: 'هوية بشرية' },
    { k: 'post01', p: '0b74231c-b3a3-4c8a-a0dc-4840faf13c59/majaal-post-01-1080-ab43207f.png', c: 'بوست منصات' },
    { k: 'post09', p: '0b74231c-b3a3-4c8a-a0dc-4840faf13c59/majaal-post-09-3asbab-1080x1350-73027440.png', c: 'بوست «ليه تختار مجال»' },
    { k: 'wordmark', p: '0b74231c-b3a3-4c8a-a0dc-4840faf13c59/majaal_logo_a_weight.png', c: '' }
  ];

  var TYPE = {
    contract: { ar: 'عقد خدمات', ic: '§', d: 'عقد إدارة وتسويق على القانون المصري بالأتعاب الحقيقية للعميل' },
    quote:    { ar: 'عرض سعر', ic: '₤', d: 'بيتبني من محرك التسعير: الباقات والبنود وسعر كل بند' },
    ops:      { ar: 'خطة تشغيل', ic: '✓', d: 'إيقاع الشهر: المحتوى والمسؤوليات والمواعيد والتقارير' },
    buyer:    { ar: 'باير بروبوزال', ic: '◉', d: 'ملف المشتري: الشرائح والدوافع والاعتراضات والرسائل' },
    ads:      { ar: 'خطة إعلانات ممولة', ic: '◎', d: 'الحملات والميزانية والاستهداف والقياس وأتعاب الإدارة' }
  };

  /* ---------- أدوات ---------- */
  function db() {
    try { if (typeof SB !== 'undefined' && SB && SB.from) return SB; } catch (e) {}
    if (!window.__mjDocsClient) {
      if (typeof supabase === 'undefined' || !supabase.createClient) throw new Error('supabase مش محمّل');
      window.__mjDocsClient = supabase.createClient(SB_URL, SB_KEY);
    }
    return window.__mjDocsClient;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n2(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function money(v) {
    var x = Math.round(n2(v) * 100) / 100;
    var s = x.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return '<span class="num">' + s + '</span>';
  }
  function egp(v) { return money(v) + ' <span style="font-size:.86em">ج.م</span>'; }
  var MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function dayAr(iso) {
    var d = iso ? new Date(iso + 'T00:00:00') : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
  }
  /* ===== A DATE ON A CONTRACT THAT PRINTS «19 2026 ديسمبر» IS A DATE THE CLIENT READS AS WRONG =====
     The string itself was right («19 ديسمبر 2026»); what moved was the bidi order: inside an RTL
     paragraph the two numeric runs and the month word are re-ordered around each other, so the year
     jumped in front of the month. The fix is not a different string, it is an isolate: one RTL island
     that the surrounding paragraph cannot re-order. Same digits everywhere in the document (Latin). */
  function dateHTML(s) { return '<span class="mjd-date" dir="rtl">' + esc(s) + '</span>'; }
  function isoToday() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(iso, n) {
    var d = new Date(iso + 'T00:00:00'); if (isNaN(d.getTime())) d = new Date();
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function monthAr(iso) {
    var d = iso ? new Date(iso + 'T00:00:00') : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return MON[d.getMonth()] + ' ' + d.getFullYear();
  }
  function docNo(prefix) {
    var d = new Date();
    var ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    var rnd = String(Math.floor(Math.random() * 900) + 100);
    return prefix + '-' + ymd + '-' + rnd;
  }
  function agency() {
    var d = { legal: 'شركة مجال أجنسي للدعاية والإعلان', cr: '', tax: '', addr: 'القاهرة، مصر', phone: '0100 220 2019 · 0108 050 6150', site: 'majaalagency.com', mail: 'hello@majaalagency.com', signer: 'محمد عثمان', role: 'المدير التنفيذي' };
    try { var s = JSON.parse(localStorage[LS_AGENCY] || 'null'); if (s) for (var k in s) if (s[k]) d[k] = s[k]; } catch (e) {}
    return d;
  }
  function saveAgency(patch) {
    var a = agency(); for (var k in patch) a[k] = patch[k];
    try { localStorage[LS_AGENCY] = JSON.stringify(a); } catch (e) {}
    return a;
  }
  function planItems(cl) {
    var p = cl && cl.plan;
    var arr = Array.isArray(p) ? p : (p && Array.isArray(p.items) ? p.items : []);
    return arr.filter(function (x) { return x && n2(x.t) > 0; });
  }
  function platformsOf(cl) { return (cl && Array.isArray(cl.platforms) ? cl.platforms : []).filter(Boolean); }

  /* ---------- الحالة ---------- */
  var S = {
    at: 0, loading: false, err: '', clients: null, contracts: null,
    root: null, type: '', form: null, doc: null, imgs: {}, busy: false
  };

  function clientById(id) {
    return (S.clients || []).filter(function (c) { return c.id === id; })[0] || null;
  }
  function contractOf(id) {
    var rows = (S.contracts || []).filter(function (k) { return k.client_id === id; });
    rows.sort(function (a, b) { return String(b.starts_on || '').localeCompare(String(a.starts_on || '')); });
    return rows[0] || null;
  }
  /* الأتعاب: العقد أولًا. clients.fee مش مصدر حقيقة — لو اختلفوا بنقولها للمستخدم */
  function feeOf(id) {
    var k = contractOf(id), c = clientById(id);
    var kf = k ? n2(k.monthly_fee) : 0;
    var cf = c ? n2(c.fee) : 0;
    return { fee: kf > 0 ? kf : cf, fromContract: kf > 0, contractFee: kf, clientFee: cf, conflict: (kf > 0 && cf > 0 && kf !== cf) || (kf > 0 && cf === 0) };
  }

  function ensure(force) {
    if (S.loading) return;
    if (S.clients && !force) return;
    S.loading = true; S.err = '';
    paint();
    var jobs = [
      db().from('clients').select('id,name,fee,currency,status,plan,platforms,brand,notes,is_office').limit(200),
      db().from('client_contracts').select('*').limit(200)
    ];
    Promise.all(jobs).then(function (r) {
      var c = r[0] || {}, k = r[1] || {};
      if (c.error) S.err = (c.error.message || 'مش قادر أجيب العملاء');
      S.clients = c.data || [];
      S.contracts = k.data || [];
      S.loading = false;
      loadArt();
      paint();
    }, function (e) {
      S.loading = false; S.err = (e && e.message) || 'مش قادر أجيب البيانات';
      paint();
    });
  }

  /* روابط الصور الموقّعة — الصور في bucket خاص، فبنجيبها بجلسة المستخدم */
  function loadArt() {
    try {
      var st = db().storage.from(BUCKET);
      ART.forEach(function (a) {
        if (S.imgs[a.k] || a.k === 'wordmark' && S.imgs.wm) return;
        st.createSignedUrl(a.p, 3600).then(function (r) {
          if (r && r.data && r.data.signedUrl) {
            S.imgs[a.k] = r.data.signedUrl;
            if (a.k === 'wordmark') S.imgs.wm = r.data.signedUrl;
            paint();
          }
        }, function () {});
      });
    } catch (e) {}
  }
  function art(k) { return S.imgs[k] || ''; }
  function shotsHtml(list, cls) {
    var ok = list.filter(function (k) { return art(k); });
    if (!ok.length) return '';
    return '<div class="mjd-shots ' + (cls || '') + '">' + ok.map(function (k) {
      var a = ART.filter(function (x) { return x.k === k; })[0] || {};
      return '<div class="mjd-shot"><img src="' + esc(art(k)) + '" alt=""><span>' + esc(a.c || '') + '</span></div>';
    }).join('') + '</div>';
  }
  function logoMark() { return 'logo-mark.png'; }


  /* ---------- هيكل الورقة ---------- */
  function head(o) {
    return '<div class="mjd-head">' +
      '<div class="lg"><img src="' + logoMark() + '" alt="مجال"><div class="nm">مجال أجنسي<small>MAJAAL AGENCY</small></div></div>' +
      '<div class="rt"><b>' + esc(o.docTitle || '') + '</b>' + (o.no ? 'رقم <span class="num">' + esc(o.no) + '</span>' : '') +
      (o.date ? ' · ' + esc(o.date) : '') + '</div></div>';
  }
  function num(v) { return '<span class="num">' + esc(v) + '</span>'; }
  function phones(a) {
    return String(a.phone || '').split('·').map(function (x) { return '<span class="num">' + esc(x.trim()) + '</span>'; }).join(' · ');
  }
  function foot(o, i, n) {
    var a = o.agency || agency();
    return '<div class="mjd-foot"><div class="pg">' + (i + 1) + ' / ' + n + '</div>' +
      '<div class="ct"><b>' + esc(a.legal) + '</b> · ' + phones(a) + '<br><span class="num">' + esc(a.site) + '</span> · <span class="num">' + esc(a.mail) + '</span></div></div>';
  }
  function sheet(html, o, i, n) {
    return '<section class="mjd-sheet">' + head(o) + '<div class="mjd-body">' + html + '</div>' + foot(o, i, n) + '</section>';
  }
  function cover(o) {
    var a = o.agency || agency();
    var meta = (o.meta || []).map(function (m) {
      return '<div><small>' + esc(m[0]) + '</small><b>' + m[1] + '</b></div>';
    }).join('');
    var bg = o.bg && art(o.bg) ? '<div class="bg" style="background-image:url(\'' + esc(art(o.bg)) + '\')"></div><div class="veil"></div>' : '<div class="glow"></div>';
    return '<section class="mjd-sheet mjd-cover">' + bg + '<div class="frame"></div>' +
      '<div class="inner">' +
        '<div class="top"><div class="brandline"><img class="em" src="' + logoMark() + '" alt="مجال"><div class="txt"><b>مجال أجنسي</b><small>MAJAAL AGENCY · EMPOWERING YOU</small></div></div></div>' +
        '<div class="mid"><div class="kind">' + esc(o.kind || '') + '</div>' +
          '<h1>' + o.title + '</h1>' +
          '<div class="sub">' + (o.sub || '') + '</div>' +
          '<div class="rule"></div></div>' +
        '<div class="meta">' + meta + '</div>' +
      '</div></section>';
  }
  function sheetsWrap(o, list) {
    var n = list.length;
    return list.map(function (h, i) { return sheet(h, o, i, n); }).join('');
  }
  function h2(n, t) { return '<h2 class="mjd-h2"><span class="n">' + n + '</span>' + esc(t) + '</h2>'; }
  function ul(items, cls) {
    return '<ul class="mjd-list ' + (cls || '') + '">' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  }
  function kv(rows) {
    return '<dl class="mjd-kv">' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
  }
  function ph(v, label) {
    return v ? esc(v) : '<span class="mjd-ph">[' + esc(label || 'يُستكمل') + ']</span>';
  }

  /* ==========================================================================
     ١) العقد — هيكل عقود الخدمات الإعلانية المتعارف عليه في مصر
     ملاحظة: مفيش مواد قانونية مخترعة ولا أرقام مواد؛ الهيكل معروف والسند
     العام هو «قانون جمهورية مصر العربية». التمبلت محتاج مراجعة محامي مرة واحدة.
     ========================================================================== */
  function T_contract(d) {
    var a = d.agency, cl = d.client, k = d.contract || {}, f = d.f;
    var fee = n2(f.fee), cur = k.currency || 'EGP', feeTxt = egp(fee);
    var start = f.start || isoToday(), months = n2(f.months) || 12;
    var end = addDays(start, months * 30);
    var notice = n2(f.notice) || 30, billing = n2(f.billing) || 1;
    var scope = f.scope || '';
    var plats = platformsOf(cl);
    var plan = planItems(cl);
    var planTxt = plan.length ? plan.map(function (p) { return esc(p.l) + ' <span class="num">' + n2(p.t) + '</span>'; }).join(' · ') : 'حسب الباقة المتفق عليها في عرض السعر المرفق';
    var o = { docTitle: 'عقد تقديم خدمات', no: d.no, date: d.date, agency: a };

    var p1 =
      h2('١', 'أطراف العقد') +
      '<div class="mjd-box"><b class="t">الطرف الأول — الوكالة</b>' +
        '<div class="mjd-p" style="margin:0">' + esc(a.legal) + '، شركة مسجلة بجمهورية مصر العربية، سجل تجاري رقم ' + ph(a.cr, 'السجل التجاري') +
        '، بطاقة ضريبية رقم ' + ph(a.tax, 'الرقم الضريبي') + '، وعنوانها ' + esc(a.addr) + '، ويمثلها في هذا العقد السيد/ ' + esc(a.signer) + ' بصفته ' + esc(a.role) + '.</div>' +
      '</div>' +
      '<div class="mjd-box"><b class="t">الطرف الثاني — العميل</b>' +
        '<div class="mjd-p" style="margin:0">' + esc(cl.name) + '، ويمثله في هذا العقد ' + ph(f.rep, 'اسم الممثل القانوني') +
        ' بصفته ' + ph(f.repRole, 'الصفة') + '، وعنوانه ' + ph(f.addr, 'عنوان العميل') +
        '، وسجل تجاري/بطاقة ضريبية ' + ph(f.cr, 'إن وجد') + '.</div>' +
      '</div>' +
      '<p class="mjd-p">وقد اتفق الطرفان، وهما بكامل أهليتهما المعتبرة قانونًا، على ما يلي:</p>' +

      h2('٢', 'التمهيد') +
      '<p class="mjd-p">حيث إن الطرف الأول يعمل في مجال التسويق الرقمي وإدارة منصات التواصل الاجتماعي وتقديم خدمات المحتوى والإعلان، وحيث إن الطرف الثاني يرغب في الاستفادة من هذه الخدمات في نطاق نشاطه، فقد اتفق الطرفان على تنظيم العلاقة بينهما بموجب هذا العقد.</p>' +

      h2('٣', 'التعريفات') +
      '<p class="mjd-p">يُقصد بالألفاظ التالية في هذا العقد المعاني المبينة قرين كل منها:</p>' +
      '<ul class="mjd-list">' +
        '<li><b>الخدمات:</b> أعمال إدارة منصات التواصل وإعداد المحتوى والتصميم والتقارير والإعلانات الممولة المتفق عليها في الملحق (أ).</li>' +
        '<li><b>المحتوى:</b> كل نص أو صورة أو تصميم أو فيديو يُعدّه الطرف الأول لنشر حساب الطرف الثاني.</li>' +
        '<li><b>الميزانية الإعلانية:</b> المبلغ الذي يدفعه الطرف الثاني لمنصات الإعلان مباشرةً أو عن طريق الطرف الأول، ولا يُعدّ أتعابًا.</li>' +
        '<li><b>الشهر التعاقدي:</b> مدة ثلاثين يومًا تبدأ من تاريخ بدء العقد أو من يوم التجديد.</li>' +
      '</ul>' +

      h2('٤', 'نطاق الخدمات') +
      '<p class="mjd-p">يقدّم الطرف الأول الخدمات التالية للطرف الثاني:</p>' +
      '<ul class="mjd-list tick">' +
        '<li>' + esc(scope || 'إدارة منصات التواصل الاجتماعي وإعداد خطة المحتوى والنشر والمتابعة') + '</li>' +
        (plats.length ? '<li>المنصات المشمولة: ' + plats.map(esc).join(' · ') + '</li>' : '') +
        '<li>الكميات الشهرية المتفق عليها: ' + planTxt + '</li>' +
        '<li>تقرير أداء شهري يوضح ما تم تنفيذه ونتائج الحسابات، ويُسلّم خلال خمسة أيام عمل من نهاية الشهر.</li>' +
      '</ul>' +
      '<p class="mjd-p">وأي عمل خارج نطاق الخدمات المذكورة أعلاه يُسعّر ويُنفّذ باتفاق كتابي منفصل بين الطرفين قبل تنفيذه.</p>';

    var p2 =
      h2('٥', 'مدة العقد والتجديد') +
      kv([
        ['تاريخ البداية', dateHTML(dayAr(start))],
        ['المدة', '<span class="num">' + months + '</span> شهرًا، تنتهي في ' + esc(dayAr(end))],
        ['التجديد', 'يُجدّد العقد تلقائيًا لمدد مماثلة ما لم يُخطر أحد الطرفين الآخر كتابةً برغبته في عدم التجديد قبل انتهاء المدة بـ <span class="num">' + notice + '</span> يومًا على الأقل.'],
        ['فترة السماح', 'أول شهر تعاقدي يُعدّ شهر تجهيز، وتُسلَّم فيه خطة المحتوى والتصاميم الافتتاحية.']
      ]) +

      h2('٦', 'الأتعاب ومواعيد السداد') +
      '<div class="mjd-stats">' +
        '<div class="mjd-stat"><b>' + feeTxt + '</b><small>الأتعاب الشهرية (إدارة ومحتوى)</small></div>' +
        '<div class="mjd-stat"><b><span class="num">' + billing + '</span></b><small>يوم الاستحقاق من كل شهر</small></div>' +
        '<div class="mjd-stat"><b><span class="num">' + notice + '</span> يوم</b><small>مدة الإخطار قبل الإنهاء</small></div>' +
      '</div>' +
      '<p class="mjd-p">يدفع الطرف الثاني للطرف الأول أتعابًا شهرية قدرها ' + feeTxt + ' تُستحق في يوم <span class="num">' + billing + '</span> من كل شهر تعاقدي، وتُسدَّد خلال خمسة أيام عمل من تاريخ الاستحقاق بموجب فاتورة رسمية تصدرها الوكالة.</p>' +
      '<ul class="mjd-list">' +
        '<li>تُسدَّد الأتعاب بتحويل بنكي أو محفظة إلكترونية إلى الحساب الذي تحدده الوكالة كتابةً.</li>' +
        '<li>يُعدّ التأخر عن السداد أكثر من خمسة عشر يومًا إخلالًا جوهريًا، ويحق للوكالة بموجبه إيقاف الخدمات بعد إخطار كتابي دون أن يُعدّ ذلك إخلالًا من جانبها.</li>' +
        '<li>الأسعار بالجنيه المصري، ولا تشمل ضريبة القيمة المضافة التي تُضاف إن وجبت قانونًا.</li>' +
        '<li>تُراجع الأتعاب سنويًا بالاتفاق الكتابي بين الطرفين، ويظل السعر الساري صالحًا حتى الاتفاق على غيره.</li>' +
      '</ul>' +

      '';
    var p2b =
      h2('٧', 'الميزانية الإعلانية') +
      '<p class="mjd-p">الميزانية الإعلانية منفصلة تمامًا عن الأتعاب، وتُدفع مقدَّمًا قبل بدء تشغيل أي حملة. ولا يتحمّل الطرف الأول أي مسؤولية عن نتائج الحملات الناتجة عن تعديل الطرف الثاني للميزانية أو إيقافها أو تغيير الاستهداف أثناء التشغيل. وأتعاب إدارة الحملات تُحسب وفق القاعدة المعلنة في عرض السعر المرفق.</p>' +

      h2('٨', 'التزامات الطرف الأول') +
      ul([
        'تنفيذ الخدمات المتفق عليها بالجودة والمعايير المهنية المتعارف عليها في المجال.',
        'تسليم المحتوى وفق المواعيد المتفق عليها في خطة التشغيل المرفقة.',
        'المحافظة على سرية بيانات الطرف الثاني وأصوله الرقمية وعدم استخدامها لغير أغراض هذا العقد.',
        'تقديم تقرير أداء شهري وأي بيانات تحتاجها المنصات لربط الحسابات.',
        'عدم نشر أي محتوى يخالف القانون أو الآداب العامة أو حقوق الملكية الفكرية للغير.'
      ], 'tick') +

      h2('٩', 'التزامات الطرف الثاني') +
      ul([
        'توفير بيانات الحسابات والوصول اللازم للمنصات، وتسليم الخامات والصور والمعلومات اللازمة لإعداد المحتوى.',
        'الرد على طلبات الاعتماد خلال ثلاثة أيام عمل من تاريخ الإرسال؛ ويُعدّ المحتوى معتمدًا إذا انقضت المدة دون رد.',
        'سداد الأتعاب والميزانية الإعلانية في مواعيدها.',
        'عدم منح صلاحية نشر أو ربط الحسابات لأي طرف ثالث دون علم الوكالة.',
        'تحمّل مسؤولية صحة أي ادعاء أو معلومة يقدّمها عن منتجاته أو خدماته وتُدرج في المحتوى.'
      ], 'tick') +

      h2('١٠', 'المحتوى والموافقات والتعديلات') +
      '<p class="mjd-p">يُسلّم المحتوى للاعتماد قبل النشر بوقت كافٍ. ويشمل كل بند محتوى تعديلين مجانيين في حدود الفكرة المعتمدة؛ وأي تعديل جوهري في الفكرة أو إعادة تنفيذ كامل يُسعّر منفصلًا. ولا يُعدّ الطرف الأول مسؤولًا عن أداء المنشور بعد نشره إذا طلب الطرف الثاني تعديلًا يخالف توصيات الوكالة.</p>';

    var p3 =
      h2('١١', 'السرية') +
      '<p class="mjd-p">يلتزم كل طرف بالمحافظة على سرية كل ما يطّلع عليه من بيانات أو معلومات تخص الطرف الآخر أو عملائه أو أسعاره أو أساليب عمله، سواء خلال سريان العقد أو بعد انتهائه، ولا يجوز الإفصاح عنها للغير إلا بإذن كتابي أو بإلزام قانوني. ويظل هذا الالتزام قائمًا لمدة ثلاث سنوات من تاريخ انتهاء العقد.</p>' +

      h2('١٢', 'الملكية الفكرية') +
      '<ul class="mjd-list">' +
        '<li>تنتقل ملكية التصاميم والمحتوى المُنتَج خصيصًا للطرف الثاني إلى الطرف الثاني بعد سداد كامل مستحقات الشهر الذي أُنتج فيه.</li>' +
        '<li>تبقى الملفات المصدرية (ملفات التصميم والفيديو) ملكًا للطرف الأول، وتُسلَّم للطرف الثاني عند طلبه بعد سداد كامل المستحقات، أو مقابل تسوية منفصلة.</li>' +
        '<li>يحق للطرف الأول عرض الأعمال في معرض أعماله ومنصاته بوصفها نماذج عمل، ما لم يعترض الطرف الثاني كتابةً.</li>' +
        '<li>يبقى لكل طرف ما يملكه من علامات تجارية وأصول مسبقة، ولا يُنشئ هذا العقد أي ترخيص باستخدام علامة الآخر لغير أغراض تنفيذ الخدمات.</li>' +
      '</ul>' +

      h2('١٣', 'عدم استقطاب العاملين') +
      '<p class="mjd-p">يلتزم الطرف الثاني خلال سريان العقد ولمدة ستة أشهر من انتهائه بعدم استقطاب أو التعاقد المباشر مع أي من العاملين أو المتعاونين الذين شاركوا في تنفيذ الخدمات، إلا بموافقة كتابية من الطرف الأول.</p>' +

      h2('١٤', 'إنهاء العقد') +
      '<ul class="mjd-list">' +
        '<li>يجوز لأي من الطرفين إنهاء العقد بإخطار كتابي قبل <span class="num">' + notice + '</span> يومًا من تاريخ الإنهاء، مع سداد كامل مستحقات الفترة المنقضية.</li>' +
        '<li>يجوز الإنهاء الفوري دون إخطار في حالة الإخلال الجوهري الذي لا يُعالَج خلال عشرة أيام من الإخطار الكتابي، أو في حالة إفلاس أحد الطرفين أو توقف نشاطه.</li>' +
        '<li>عند الإنهاء تُسلَّم الأعمال المنفذة حتى تاريخه، وتُصفّى المستحقات، وتُعاد أصول الحسابات الرقمية للطرف الثاني خلال خمسة أيام عمل.</li>' +
      '</ul>' +

      '';
    var p3b =
      h2('١٥', 'القوة القاهرة') +
      '<p class="mjd-p">لا يُعدّ أي من الطرفين مسؤولًا عن تأخير أو توقف ناتج عن قوة قاهرة خارجة عن إرادته، مثل الكوارث الطبيعية أو قرارات الجهات الرسمية أو انقطاع شبكات الاتصال أو تعطل المنصات العالمية، على أن يُخطر الطرف المتأثر الطرف الآخر كتابةً خلال سبعة أيام، وتُعلَّق الالتزامات مدة استمرار السبب.</p>' +

      h2('١٦', 'تعديل العقد والإخطارات') +
      '<p class="mjd-p">لا يُعدّل هذا العقد إلا بملحق كتابي موقّع من الطرفين. وتُوجَّه الإخطارات إلى عناوين الطرفين المذكورة في صدر العقد أو إلى البريد الإلكتروني/الواتساب المسجلين، وتُعدّ الإخطارات المرسلة بهما منتجة لآثارها.</p>' +

      h2('١٧', 'القانون الواجب التطبيق والاختصاص القضائي') +
      '<p class="mjd-p">يخضع هذا العقد وتفسيره وتنفيذه لأحكام قانون جمهورية مصر العربية. وتختص محاكم القاهرة بالنظر في أي نزاع ينشأ عن تنفيذ هذا العقد أو تفسيره، دون الإخلال بحق الطرفين في محاولة التسوية الودية أولًا.</p>' +

      h2('١٨', 'أحكام عامة') +
      '<ul class="mjd-list">' +
        '<li>هذا العقد والملاحق المرفقة به تُكوّن الاتفاق الكامل بين الطرفين وتُلغي ما سبقها من اتفاقات شفهية في ذات الموضوع.</li>' +
        '<li>إذا بطل أي بند من بنود هذا العقد، يبقى باقي العقد صحيحًا ونافذًا، ويُستبدل البند الباطل بما يقترب من غايته.</li>' +
        '<li>يُحرَّر هذا العقد من نسختين بيد كل طرف نسخة للعمل بها عند اللزوم.</li>' +
      '</ul>' +
      '<div class="mjd-sign">' +
        '<div class="b"><b>عن الطرف الأول — ' + esc(a.legal) + '</b><small>' + esc(a.signer) + ' · ' + esc(a.role) + '</small><div class="ln">التوقيع والخاتم</div><div class="ln">التاريخ: ' + dateHTML(d.date) + '</div></div>' +
        '<div class="b"><b>عن الطرف الثاني — ' + esc(cl.name) + '</b><small>' + ph(f.rep, 'الاسم') + ' · ' + ph(f.repRole, 'الصفة') + '</small><div class="ln">التوقيع والخاتم</div><div class="ln">التاريخ: ' + dateHTML(d.date) + '</div></div>' +
      '</div>';

    var annex =
      h2('م', 'الملحق (أ) — نطاق الخدمات والكميات الشهرية') +
      '<table class="mjd-tbl"><thead><tr><th>البند</th><th class="c">الكمية / الشهر</th><th>ملاحظات</th></tr></thead><tbody>' +
      (plan.length ? plan.map(function (p) {
        return '<tr><td>' + esc(p.l) + '</td><td class="c"><span class="num">' + n2(p.t) + '</span></td><td>' + esc(p.k === 'ads' ? 'ميزانية تُدفع منفصلة عن الأتعاب' : '') + '</td></tr>';
      }).join('') : '<tr><td>حسب الباقة المتفق عليها</td><td class="c">—</td><td>تُحدَّد في عرض السعر المرفق</td></tr>') +
      '<tr class="sum"><td>الأتعاب الشهرية</td><td class="c">—</td><td class="amt">' + feeTxt + '</td></tr>' +
      '</tbody></table>' +
      (plats.length ? '<p class="mjd-p"><b>المنصات المشمولة:</b> ' + plats.map(esc).join(' · ') + '</p>' : '') +
      '<div class="mjd-note-in">هذا الملحق جزء لا يتجزأ من العقد، وأي إضافة على الكميات المذكورة تُسعّر بندًا مستقلًا وفق قائمة أسعار الوكالة السارية وقت الطلب.</div>' +
      shotsHtml(['square1', 'services', 'post01'], '') ;

    return [cover({
      kind: 'CONTRACT · عقد خدمات', bg: 'people', title: 'عقد تقديم خدمات<br>إدارة وتسويق رقمي',
      sub: 'اتفاق بين ' + esc(a.legal) + ' و' + esc(cl.name) + ' على إدارة المحتوى والمنصات والإعلانات الممولة وفق النطاق والكميات المتفق عليها.',
      meta: [
        ['العميل', esc(cl.name)],
        ['رقم العقد', '<span class="num">' + esc(d.no) + '</span>'],
        ['تاريخ التحرير', dateHTML(d.date)],
        ['الأتعاب الشهرية', feeTxt]
      ], agency: a
    }), sheetsWrap(o, [p1, p2, p2b, p3, p3b, annex])].join('');
  }

  /* ==========================================================================
     ٢) عرض السعر — كله من محرك التسعير، مفيش رقم مكتوب بالإيد
     ========================================================================== */
  function quoteFor(f) {
    var P = window.MAJAAL_PRICING;
    if (!P) return { ok: false, error: 'محرك التسعير مش محمّل (pricing-engine.js)' };
    var items = [];
    Object.keys(f.items || {}).forEach(function (code) {
      var q = n2(f.items[code]);
      if (q > 0) items.push({ code: code, qty: q });
    });
    return P.priceQuote({
      usePackage: !!f.pkg,
      items: items,
      adBudgetNet: n2(f.adNet),
      campaigns: n2(f.campaigns),
      reelsShotByMajaal: false
    });
  }

  function T_quote(d) {
    var P = window.MAJAAL_PRICING, a = d.agency, cl = d.client, f = d.f;
    var r = d.quote || quoteFor(f);
    if (!r || !r.ok) {
      return '<section class="mjd-sheet"><div class="mjd-body"><h2 class="mjd-h2"><span class="n">!</span>تعذّر بناء العرض</h2><p class="mjd-p">' + esc((r && r.error) || 'خطأ غير معروف') + '</p></div></section>';
    }
    var t = r.totals, valid = addDays(d.iso, n2(f.valid) || 14);
    var o = { docTitle: 'عرض سعر', no: d.no, date: d.date, agency: a };

    /* محتويات الباقة بتتقرأ من PACKAGE.includes — مش من بنود العميل — عشان الجدول
       يوري كل اللي الباقة بتغطيه فعلًا، ومجموع بنوده لازم يساوي سعر الباقة. */
    var pkList = Object.keys(P.PACKAGE.includes).map(function (code) {
      var c = P.CATALOG_BY_CODE[code] || {};
      var q = P.PACKAGE.includes[code];
      return { name: c.name || code, unit: c.unit || '', qty: q, price: n2(c.price), value: q * n2(c.price) };
    });
    var pkSum = pkList.reduce(function (a, x) { return a + x.value; }, 0);
    var coveredRows = pkList.map(function (c) {
      return '<tr><td>' + esc(c.name) + '</td><td class="c"><span class="num">' + c.qty + '</span></td>' +
        '<td class="c">' + esc(c.unit) + '</td><td class="l amt">' + money(c.value) + '</td></tr>';
    }).join('');

    var lineRows = (r.lines || []).map(function (l) {
      return '<tr><td>' + esc(l.label) + (l.note ? '<small>' + esc(l.note) + '</small>' : '') + '</td>' +
        '<td class="c"><span class="num">' + l.qty + '</span></td>' +
        '<td class="c">' + esc(l.unit || '') + '</td>' +
        '<td class="c amt">' + money(l.unitPrice) + '</td>' +
        '<td class="l amt">' + money(l.amount) + '</td></tr>';
    }).join('');

    var totalsRows =
      (t.packagePrice > 0 ? '<tr><td>باقة FULL SOCIAL — اشتراك شهري</td><td class="l amt">' + money(t.packagePrice) + '</td></tr>' : '') +
      (t.extras > 0 ? '<tr><td>بنود إضافية فوق الباقة</td><td class="l amt">' + money(t.extras) + '</td></tr>' : '') +
      (t.mediaBuying > 0 ? '<tr><td>أتعاب إدارة الحملات</td><td class="l amt">' + money(t.mediaBuying) + '</td></tr>' : '') +
      (t.shooting !== 0 ? '<tr><td>التصوير (صافي بعد الخصم)</td><td class="l amt">' + money(t.shooting) + '</td></tr>' : '') +
      '<tr class="sum"><td>إجمالي الأتعاب الشهرية</td><td class="l amt">' + money(t.services) + '</td></tr>' +
      (t.adNet > 0 ? '<tr><td>الميزانية الإعلانية الصافية (تُدفع للمنصات)</td><td class="l amt">' + money(t.adNet) + '</td></tr>' +
        '<tr><td>زيادة على الميزانية <span class="num">20%</span> (ضريبة <span class="num">14%</span> + رسوم إدارية <span class="num">6%</span>)</td><td class="l amt">' + money(t.adMarkup) + '</td></tr>' +
        '<tr><td>إجمالي الميزانية الإعلانية</td><td class="l amt">' + money(t.adTotal) + '</td></tr>' : '') +
      '<tr class="grand"><td>الإجمالي المستحق شهريًا</td><td class="l amt">' + money(t.grandTotal) + ' ج.م</td></tr>';

    var p1 =
      '<p class="mjd-lead">عرض سعر مُعدّ لـ <b>' + esc(cl.name) + '</b> بناءً على نطاق العمل المتفق عليه. كل بند وسعره مأخوذ من قائمة أسعار مجال السارية، والعرض ساري حتى <b>' + esc(dayAr(valid)) + '</b>.</p>' +
      kv([
        ['العميل', esc(cl.name)],
        ['التاريخ', dateHTML(d.date)],
        ['رقم العرض', '<span class="num">' + esc(d.no) + '</span>'],
        ['صلاحية العرض', '<span class="num">' + (n2(f.valid) || 14) + '</span> يومًا — حتى ' + esc(dayAr(valid))],
        ['دورة الفوترة', 'شهرية — تُستحق في يوم <span class="num">' + (n2(f.billing) || 1) + '</span> من كل شهر']
      ]) +

      (r.usePackage ?
        h2('١', 'الباقة المشمولة') +
        '<div class="mjd-box gold"><b class="t">' + esc(P.PACKAGE.name) + ' — ' + egp(P.PACKAGE.price) + ' شهريًا</b>' +
          '<div class="mjd-p" style="margin:0 0 2mm">' + esc(P.PACKAGE.notIncluded) + '</div>' +
        '</div>' +
        '<table class="mjd-tbl"><thead><tr><th>البند داخل الباقة</th><th class="c">الكمية</th><th class="c">الوحدة</th><th class="l">القيمة بسعر الكتالوج</th></tr></thead><tbody>' +
        coveredRows +
        '<tr class="sum"><td>مجموع بنود الباقة</td><td class="c">—</td><td class="c">—</td><td class="l amt">' + money(pkSum) + '</td></tr>' +
        '<tr class="sum"><td>سعر الباقة الشهري</td><td class="c">—</td><td class="c">—</td><td class="l amt">' + money(t.packagePrice) + '</td></tr>' +
        '</tbody></table>'
        : '') +

      h2(r.usePackage ? '٢' : '١', (r.lines && r.lines.length) ? 'بنود إضافية وأسعارها' : 'بنود العرض') +
      ((r.lines && r.lines.length) ?
        '<table class="mjd-tbl"><thead><tr><th>البند</th><th class="c">الكمية</th><th class="c">الوحدة</th><th class="c">سعر الوحدة</th><th class="l">الإجمالي</th></tr></thead><tbody>' + lineRows + '</tbody></table>'
        : '<div class="mjd-note-in">مفيش بنود إضافية — كل المطلوب مغطّى بالباقة.</div>') +

      ((r.unpriced && r.unpriced.length) ?
        '<div class="mjd-box"><b class="t">بنود مش مسعّرة — مش محسوبة في الإجمالي</b>' + ul(r.unpriced.map(function (u) {
          return '<b>' + esc(u.label) + '</b> × <span class="num">' + u.qty + '</span> — ' + esc(u.reason);
        })) + '</div>' : '');

    var p2 =
      h2('٣', 'الإجماليات') +
      '<table class="mjd-tbl"><tbody>' + totalsRows + '</tbody></table>' +
      '<div class="mjd-note-in">الإجمالي الشهري <b>' + egp(t.grandTotal) + '</b>' +
        (t.adNet > 0 ? ' يشمل الميزانية الإعلانية وزيادتها، وهي مبالغ تُدفع للمنصات ولا تُعدّ أتعابًا للوكالة.' : '.') +
        ' وقيمة الأتعاب وحدها <b>' + egp(t.services) + '</b> شهريًا.</div>' +

      ((r.notes && r.notes.length) ? '<div class="mjd-box"><b class="t">ملاحظات التشغيل</b>' + ul(r.notes) + '</div>' : '') +
      ((r.warnings && r.warnings.length) ? '<div class="mjd-box"><b class="t">تنبيهات</b>' + ul(r.warnings) + '</div>' : '') +

      h2('٤', 'شروط العرض') +
      ul([
        'الأسعار بالجنيه المصري، ولا تشمل ضريبة القيمة المضافة التي تُضاف إن وجبت قانونًا.',
        'العرض ساري حتى <b>' + esc(dayAr(valid)) + '</b>، وبعدها تُراجع الأسعار قبل التنفيذ.',
        'الميزانية الإعلانية تُدفع مقدَّمًا قبل تشغيل الحملة، وهي منفصلة عن الأتعاب.',
        'كل بند محتوى يشمل تعديلين مجانيين في حدود الفكرة المعتمدة؛ التعديل الجوهري أو إعادة التنفيذ يُسعّر منفصلًا.',
        'الأسعار مبنية على الكميات المذكورة؛ أي زيادة تُسعّر بسعر الكتالوج الساري.',
        'بدء التنفيذ يبدأ من تاريخ استلام الدفعة الأولى واعتماد خطة المحتوى.',
        'الارتباط بهذا العرض يعني الموافقة على الشروط أعلاه، ويُستكمل بعقد خدمة موقّع بين الطرفين.'
      ]) +

      '';
    var p3 =
      h2('٥', 'من شغلنا') +
      shotsHtml(['square1', 'post09', 'people'], '') +
      h2('٦', 'ليه مجال') +
      ul([
        'فريق متكامل: استراتيجية ومحتوى وتصميم وإعلانات تحت سقف واحد — مش أربع جهات بتنسّق مع بعض.',
        'تقرير شهري بأرقام المنصات نفسها، مش تقديرات — بتعرف كل جنيه راح فين.',
        'هوية بصرية ثابتة على كل منصة، والتصميم بيتعمل بنفس معايير الشغل اللي شوفته فوق.',
        'عقد وشروط معلنة من الأول: مفيش بنود مستخبية ولا مصاريف بتظهر في آخر الشهر.'
      ]) +
      '<div class="mjd-sign">' +
        '<div class="b"><b>عن مجال أجنسي</b><small>' + esc(a.signer) + ' · ' + esc(a.role) + '</small><div class="ln">التوقيع</div></div>' +
        '<div class="b"><b>موافقة العميل — ' + esc(cl.name) + '</b><small>بالموافقة على العرض والشروط أعلاه</small><div class="ln">الاسم والتوقيع والتاريخ</div></div>' +
      '</div>';

    return [cover({
      kind: 'QUOTATION · عرض سعر', bg: 'post01', title: 'عرض سعر<br>خدمات سوشيال ميديا',
      sub: 'عرض مُسعّر بالكامل لـ ' + esc(cl.name) + ' — الباقة والبنود والميزانية الإعلانية بأسعار مجال السارية.',
      meta: [
        ['العميل', esc(cl.name)],
        ['رقم العرض', '<span class="num">' + esc(d.no) + '</span>'],
        ['صالح حتى', esc(dayAr(valid))],
        ['الإجمالي الشهري', egp(t.grandTotal)]
      ], agency: a
    }), sheetsWrap(o, [p1, p2, p3])].join('');
  }

  /* ==========================================================================
     ٣) خطة التشغيل
     ========================================================================== */
  function T_ops(d) {
    var a = d.agency, cl = d.client, f = d.f;
    var plats = platformsOf(cl), plan = planItems(cl);
    var month = f.month || (isoToday().slice(0, 8) + '01');
    var o = { docTitle: 'خطة تشغيل', no: d.no, date: d.date, agency: a };
    var posts = 0, reels = 0, stories = 0, ads = 0;
    plan.forEach(function (p) {
      if (p.k === 'posts') posts += n2(p.t);
      if (p.k === 'reels') reels += n2(p.t);
      if (p.k === 'stories') stories += n2(p.t);
      if (p.k === 'ads') ads += n2(p.t);
    });

    var p1 =
      '<p class="mjd-lead">خطة تشغيل شهر <b>' + esc(monthAr(month)) + '</b> لـ <b>' + esc(cl.name) + '</b>. الخطة بتحوّل الباقة المتفق عليها إلى شغل يومي بمواعيد ومسؤوليات واضحة، وكل بند فيها له مسؤول وتاريخ تسليم.</p>' +
      '<div class="mjd-stats">' +
        '<div class="mjd-stat"><b>' + (plan.length ? '<span class="num">' + posts + '</span>' : '—') + '</b><small>بوستات الشهر</small></div>' +
        '<div class="mjd-stat"><b>' + (plan.length ? '<span class="num">' + reels + '</span>' : '—') + '</b><small>ريلز الشهر</small></div>' +
        '<div class="mjd-stat"><b>' + (plan.length ? '<span class="num">' + stories + '</span>' : '—') + '</b><small>ستوريز الشهر</small></div>' +
      '</div>' +
      h2('١', 'أهداف الشهر') +
      ul([
        'الالتزام بجدول النشر المتفق عليه بدون أي يوم فاضي على ' + (plats.length ? plats.map(esc).join(' و') : 'المنصات المشمولة') + '.',
        'رفع معدل التفاعل تدريجيًا بالمحتوى اللي بيشتغل مع الجمهور الفعلي للحساب.',
        ads > 0 ? 'تشغيل ميزانية الإعلانات (<span class="num">' + ads.toLocaleString('en-US') + '</span> ج.م) على الحملات الأعلى تحويلًا.' : 'تجهيز أصول الحملات الجاهزة للتشغيل وقت الحاجة.',
        'تسليم تقرير أداء الشهر بأرقام المنصات نفسها، من غير تقديرات.'
      ]) +

      h2('٢', 'نطاق الشغل الشهري') +
      '<table class="mjd-tbl"><thead><tr><th>البند</th><th class="c">الكمية</th><th>المسؤول</th><th>ملاحظات</th></tr></thead><tbody>' +
      (plan.length ? plan.map(function (p) {
        return '<tr><td>' + esc(p.l) + '</td><td class="c"><span class="num">' + n2(p.t) + '</span></td><td>' + esc(f.owner || 'فريق المحتوى') + '</td><td>' + esc(p.k === 'ads' ? 'ميزانية تُدار بحملات منفصلة' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="4">البلان لسه مش متحدد على كارت العميل — يتحدد قبل بداية الشهر.</td></tr>') +
      '</tbody></table>' +
      (plats.length ? '<p class="mjd-p"><b>المنصات:</b> ' + plats.map(esc).join(' · ') + '</p>' : '') +

      h2('٣', 'إيقاع الشغل الأسبوعي') +
      '<table class="mjd-tbl"><thead><tr><th>اليوم</th><th>الشغل</th><th>مخرَج اليوم</th></tr></thead><tbody>' +
      [
        ['السبت', 'مراجعة خطة الأسبوع وتجهيز الأفكار وكتابة الكابشن', 'خطة الأسبوع معتمدة'],
        ['الأحد', 'تصميم أول دفعة محتوى + تجهيز المونتاج', 'تصاميم جاهزة للاعتماد'],
        ['الاثنين', 'اعتماد العميل + النشر + متابعة التعليقات والرسائل', 'محتوى منشور'],
        ['الثلاثاء', 'دفعة التصميم الثانية + مراجعة أداء الحملات', 'تصاميم + قراءة أرقام الحملة'],
        ['الأربعاء', 'مونتاج الريلز + تعديلات الاعتماد', 'ريلز جاهز للنشر'],
        ['الخميس', 'نشر + تجميع أرقام الأسبوع', 'تقرير أسبوعي مختصر'],
        ['الجمعة', 'متابعة خفيفة + جدولة الأسبوع القادم', 'جدول الأسبوع القادم']
      ].map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('') +
      '</tbody></table>';

    var p2 =
      h2('٤', 'المسؤوليات والمواعيد') +
      '<table class="mjd-tbl"><thead><tr><th>مين</th><th>مسؤول عن إيه</th><th>قبل كام يوم من النشر</th></tr></thead><tbody>' +
      [
        ['العميل', 'الخامات والصور ومعلومات العروض والأسعار', '٣ أيام عمل'],
        ['العميل', 'اعتماد المحتوى قبل النشر', 'يوم عمل واحد'],
        ['الوكالة', 'كتابة المحتوى وتصميمه ومونتاجه', 'حسب جدول الأسبوع'],
        ['الوكالة', 'النشر والجدولة ومتابعة التعليقات', 'يوم النشر'],
        ['الوكالة', 'تقرير الأداء الشهري', 'خلال ٥ أيام عمل من نهاية الشهر']
      ].map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td class="c">' + esc(r[2]) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      '<div class="mjd-note-in">أي تأخير في الخامات أو الاعتماد من جانب العميل بيأجل النشر بنفس المدة، عشان الجودة تفضل زي ما اتفقنا.</div>' +

      h2('٥', 'مراحل الشهر') +
      '<table class="mjd-tbl"><thead><tr><th>المرحلة</th><th>الشغل</th><th>المخرَج</th></tr></thead><tbody>' +
      [
        ['الأسبوع ١', 'تثبيت خطة المحتوى وأفكار الشهر واعتمادها', 'تقويم محتوى الشهر'],
        ['الأسبوع ٢', 'إنتاج الدفعة الأولى + تشغيل الحملات', 'محتوى منشور + حملة شغالة'],
        ['الأسبوع ٣', 'إنتاج الدفعة الثانية + تحسين الحملات', 'محتوى + تحسين استهداف'],
        ['الأسبوع ٤', 'إغلاق الشهر + تجميع الأرقام', 'تقرير الشهر وخطة اللي بعده']
      ].map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('') +
      '</tbody></table>' +

      '';
    var p3 =
      h2('٦', 'القياس') +
      ul([
        'الوصول والتفاعل (لايكات، كومنتات، حفظ، مشاركة) لكل منشور.',
        'نمو المتابعين ونسبة الجمهور الجديد.',
        'عدد الرسائل والاستفسارات الجاية من المنصات.',
        'تكلفة النتيجة على الحملات الممولة (تكلفة الرسالة / تكلفة النقرة / تكلفة الليد).',
        'الالتزام بجدول النشر: عدد البوستات المنشورة مقابل المخطط.'
      ]) +
      '<p class="mjd-p">كل الأرقام دي بتتجمع من إحصاءات المنصات نفسها، ومفيش رقم بيتكتب بالتقدير. اللي مفيش وراه بيانات بيظهر «—» مش صفر.</p>' +
      shotsHtml(['services', 'square2', 'people'], '');

    return [cover({
      kind: 'OPERATIONS · خطة تشغيل', bg: 'services', title: 'خطة تشغيل<br>' + esc(monthAr(month)),
      sub: 'إيقاع الشغل اليومي والأسبوعي لـ ' + esc(cl.name) + ' — مين بيعمل إيه، وامتى، وإيه المخرَج.',
      meta: [
        ['العميل', esc(cl.name)],
        ['الشهر', esc(monthAr(month))],
        ['المنصات', esc(plats.length ? plats.join(' · ') : 'حسب الباقة')],
        ['الإصدار', '<span class="num">' + esc(d.no) + '</span>']
      ], agency: a
    }), sheetsWrap(o, [p1, p2, p3])].join('');
  }

  /* ==========================================================================
     ٤) الباير بروبوزال — ملف المشتري: مين بيشتري، وليه، وإيه اللي بيمنعه
     ========================================================================== */
  function T_buyer(d) {
    var a = d.agency, cl = d.client, f = d.f, p = f.persona || {};
    var plats = platformsOf(cl);
    var o = { docTitle: 'باير بروبوزال', no: d.no, date: d.date, agency: a };
    var objs = (p.objections || []).split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    var ans = (p.answers || []).split('|').map(function (s) { return s.trim(); });
    var objRows = objs.map(function (x, i) {
      return '<tr><td>' + esc(x) + '</td><td>' + esc(ans[i] || 'يُحدَّد مع العميل') + '</td></tr>';
    }).join('');

    var p1 =
      '<p class="mjd-lead">ملف المشتري لـ <b>' + esc(cl.name) + '</b> — مين اللي بياخد قرار الشراء فعلًا، وإيه اللي بيدفعه، وإيه اللي بيوقفه، والرسائل اللي بتقابله في كل مرحلة.</p>' +
      kv([
        ['الشريحة الأساسية', '<b>' + esc(p.name || 'العميل الأساسي') + '</b>'],
        ['السن', esc(p.age || '—')],
        ['النوع', esc(p.gender || 'الكل')],
        ['النطاق الجغرافي', esc(p.geo || 'القاهرة والجيزة')],
        ['المستوى الاقتصادي', esc(p.income || '—')],
        ['المنصات', esc(plats.length ? plats.join(' · ') : 'حسب الباقة')]
      ]) +
      h2('١', 'يوم في حياة العميل') +
      '<p class="mjd-p">' + esc(p.day || 'بيتعرف على البراند من منشور أو إعلان، بيدخل الحساب يتفرج على الشغل، وبيسأل في الرسائل عن التفاصيل قبل أي قرار. الحساب اللي بيجاوب بسرعة وبوضوح هو اللي بياخد الفلوس.') + '</p>' +
      h2('٢', 'الدوافع — إيه اللي بيدفعه') +
      ul((p.pains || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean).map(esc)) +
      h2('٣', 'العقبات — إيه اللي بيمنعه') +
      ul((p.blockers || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean).map(esc)) +
      '<div class="mjd-note-in">الشرائح والدوافع هنا قراءة أولية مبنية على طبيعة نشاط ' + esc(cl.name) +
        ' وعلى شكل الحساب ومنصاته. أول شهر بيانات من المنصات هو اللي بيصحّحها — بنرجع نعدّل الملف بعد كده بأرقام حقيقية.</div>';

    var p2 =
      h2('٤', 'الاعتراضات والرد عليها') +
      (objRows ? '<table class="mjd-tbl"><thead><tr><th>الاعتراض</th><th>الرد في المحتوى والرسائل</th></tr></thead><tbody>' + objRows + '</tbody></table>'
        : '<div class="mjd-note-in">تُكتب الاعتراضات المتوقعة ورد كل واحد عليها قبل أول حملة.</div>') +
      h2('٥', 'الرسائل الأساسية') +
      ul([
        '<b>الرسالة الأولى — الثقة:</b> ' + esc(p.m1 || 'بنشتغل بأرقام وإحصاءات، مش بكلام.'),
        '<b>الرسالة الثانية — الفرق:</b> ' + esc(p.m2 || 'فريق متكامل: استراتيجية ومحتوى وتصميم وإعلانات في مكان واحد.'),
        '<b>الرسالة الثالثة — الخطوة:</b> ' + esc(p.m3 || 'ابدأ بخطوة واضحة: كلّمنا وابعتلنا احتياجك، وهنرد بخطة وسعر.'),
      ]) +
      '';
    var p3 =
      h2('٦', 'المحتوى اللي بيشتغل مع الشريحة') +
      '<table class="mjd-tbl"><thead><tr><th>نوع المحتوى</th><th>وظيفته</th><th>التكرار المقترح</th></tr></thead><tbody>' +
      [
        ['قبل وبعد / نتائج', 'إثبات القدرة على التغيير', 'بوست كل أسبوع'],
        ['شهادة عميل', 'بناء ثقة من طرف ثالث', 'مرة كل أسبوعين'],
        ['كواليس الشغل', 'قرب وإنسانية البراند', 'ستوري ٢–٣ مرات أسبوعيًا'],
        ['تعليمي قصير', 'القيمة قبل البيع', 'ريل أسبوعيًا'],
        ['عرض مباشر', 'تحويل المهتم لمشتري', 'حملة ممولة كل شهر']
      ].map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td class="c">' + esc(r[2]) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      h2('٧', 'القنوات والتوقيت') +
      ul([
        (plats.length ? plats.map(esc).join(' · ') : 'المنصات المشمولة') + ' — النشر الأساسي.',
        'الرسائل المباشرة: أول ١٥ دقيقة من أي استفسار هي الفرق بين ليد وضائع.',
        'أوقات النشر المقترحة: من ٦ لـ ٩ مساءً أيام الأسبوع، والجمعة بعد الصلاة.',
        'الحملات الممولة: تشتغل على نفس الشريحة دي، والاستهداف يتظبط على الكلام اللي في الملف ده.'
      ]) +
      shotsHtml(['post09', 'square1', 'people'], '');

    return [cover({
      kind: 'BUYER PROPOSAL · ملف المشتري', bg: 'post09', title: 'باير بروبوزال<br>' + esc(cl.name),
      sub: 'مين بيشتري من ' + esc(cl.name) + '، وإيه اللي بيدفعه، وإيه اللي بيوقفه، وإزاي بنكلمه.',
      meta: [
        ['العميل', esc(cl.name)],
        ['الشريحة', esc(p.name || 'العميل الأساسي')],
        ['التاريخ', dateHTML(d.date)],
        ['الإصدار', '<span class="num">' + esc(d.no) + '</span>']
      ], agency: a
    }), sheetsWrap(o, [p1, p2, p3])].join('');
  }

  /* ==========================================================================
     ٥) خطة الإعلانات الممولة — الميزانية والاستهداف والقياس + أتعاب المحرك
     ========================================================================== */
  function T_ads(d) {
    var P = window.MAJAAL_PRICING, a = d.agency, cl = d.client, f = d.f;
    var budget = n2(f.budget), days = n2(f.days) || 30, camps = n2(f.campaigns) || 2;
    var mb = (P && P.RULES && P.RULES.mediaBuying) || { flatFeePerCampaign: 3500, flatBudgetCeiling: 20000, revenueShareRate: 0.2 };
    var fee, basis;
    if (budget <= mb.flatBudgetCeiling) { fee = mb.flatFeePerCampaign * camps; basis = 'مسطّحة: ' + money(mb.flatFeePerCampaign) + ' للحملة'; }
    else { fee = mb.revenueShareRate * budget; basis = '<span class="num">20%</span> من إجمالي الميزانية'; }
    var split = [
      ['وعي (Awareness)', 40, 'تعريف بالبراند والعرض على أوسع شريحة'],
      ['تفاعل واهتمام (Consideration)', 35, 'محتوى بيبني رغبة وبيجمع المتفاعلين'],
      ['تحويل (Conversion)', 25, 'رسائل وزيارات للحساب وطلبات مباشرة']
    ];
    var o = { docTitle: 'خطة إعلانات ممولة', no: d.no, date: d.date, agency: a };

    var p1 =
      '<p class="mjd-lead">خطة إعلانات ممولة لـ <b>' + esc(cl.name) + '</b> لمدة <b><span class="num">' + days + '</span></b> يومًا بميزانية <b>' + egp(budget) + '</b>. الميزانية دي تُدفع للمنصات، وأتعاب إدارة الحملات منفصلة عنها.</p>' +
      '<div class="mjd-stats">' +
        '<div class="mjd-stat"><b>' + egp(budget) + '</b><small>الميزانية الإعلانية</small></div>' +
        '<div class="mjd-stat"><b><span class="num">' + camps + '</span></b><small>عدد الحملات</small></div>' +
        '<div class="mjd-stat"><b>' + egp(fee) + '</b><small>أتعاب إدارة الحملات</small></div>' +
      '</div>' +
      h2('١', 'الهدف') +
      '<p class="mjd-p">' + esc(f.objective || 'تحويل أكبر عدد من الجمهور المهتم لاستفسارات حقيقية على الواتساب والرسائل، مع بناء جمهور معيد للاستهداف يخدم الشهور اللي بعدها.') + '</p>' +
      h2('٢', 'توزيع الميزانية') +
      '<table class="mjd-tbl"><thead><tr><th>المرحلة</th><th class="c">النسبة</th><th class="c">المبلغ</th><th>وظيفتها</th></tr></thead><tbody>' +
      split.map(function (s) {
        return '<tr><td>' + esc(s[0]) + '</td><td class="c"><span class="num">' + s[1] + '%</span></td><td class="c amt">' + money(budget * s[1] / 100) + '</td><td>' + esc(s[2]) + '</td></tr>';
      }).join('') +
      '<tr class="sum"><td>الإجمالي</td><td class="c"><span class="num">100%</span></td><td class="c amt">' + money(budget) + '</td><td>—</td></tr>' +
      '</tbody></table>' +
      h2('٣', 'هيكل الحملات') +
      '<table class="mjd-tbl"><thead><tr><th>الحملة</th><th>الهدف</th><th>المدة</th><th class="c">الميزانية</th></tr></thead><tbody>' +
      (function () {
        /* عدد الحملات اللي المستخدم اختاره، وآخر حملة بتاخد الباقي — عشان مجموع
           ميزانيات الحملات يساوي الميزانية الكلية دايمًا، مهما كان العدد. */
        var n = Math.max(1, Math.min(3, camps));
        var rows = [
          ['حملة ١ — وعي', 'وصول لأوسع شريحة مشابهة للجمهور الحالي', 40],
          ['حملة ٢ — تفاعل ورسائل', 'رسائل مباشرة وزيارات للحساب', 35],
          ['حملة ٣ — إعادة استهداف', 'اللي تفاعل مع الحساب أو شاف ٥٠% من الفيديو', 25]
        ];
        var used = rows.slice(0, n);
        if (n === 2) { used[1][0] = 'حملة ٢ — تفاعل وتحويل'; used[1][1] = 'رسائل مباشرة وزيارات للحساب + إعادة استهداف المتفاعلين'; }
        var sumPrev = used.slice(0, n - 1).reduce(function (a, x) { return a + x[2]; }, 0);
        used[n - 1][2] = 100 - sumPrev;
        return used.map(function (r) {
          return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td class="c">' + days + ' يوم</td>' +
            '<td class="c amt">' + money(budget * r[2] / 100) + '</td></tr>';
        }).join('') + '<tr class="sum"><td>إجمالي الحملات</td><td>—</td><td class="c">' + days + ' يوم</td><td class="c amt">' + money(budget) + '</td></tr>';
      })() +
      '</tbody></table>' +
      '<div class="mjd-note-in">توزيع الميزانية على الحملات قابل للتعديل خلال التشغيل حسب النتائج، بشرط إخطار العميل بأي تغيير يزيد عن <span class="num">20%</span> من ميزانية أي حملة.</div>';

    var p2 =
      h2('٤', 'الاستهداف') +
      kv([
        ['النطاق الجغرافي', esc(f.geo || 'القاهرة والجيزة — مع استثناء المناطق اللي مش بتشتري')],
        ['السن', esc(f.age || '21 – 50')],
        ['النوع', esc(f.gender || 'الكل، مع فصل النتائج لو الفرق واضح')],
        ['الاهتمامات', esc(f.interests || 'الاهتمامات المباشرة بنشاط العميل + الجمهور المشابه (Lookalike) من متفاعلي الحساب')],
        ['الجماهير', 'جمهور الحساب · متفاعلو ٣٠ يوم · زوار الملف · قوائم العملاء لو متاحة']
      ]) +
      h2('٥', 'الكرييتف المطلوب') +
      ul([
        '٣ فيديوهات رأسية ٩:١٦ (١٥–٣٠ ثانية) بهوك في أول ٣ ثواني.',
        '٣ صور ثابتة بنفس هوية البراند — واحدة عرض، واحدة شهادة، واحدة قبل/بعد.',
        'نسخة نصية قصيرة لكل إعلان (سطر أول + عرض + دعوة لخطوة).',
        'نسخة احتياطية من كل أصل للتجربة ضد الأصل الأساسي (A/B).'
      ]) +
      '';
    var p3 =
      h2('٦', 'القياس والتقارير') +
      '<table class="mjd-tbl"><thead><tr><th>المؤشر</th><th>المعنى</th><th class="c">قراءة أسبوعية</th></tr></thead><tbody>' +
      [
        ['الوصول والتكرار', 'كام واحد شاف الإعلان وكام مرة', '✔'],
        ['تكلفة الرسالة', 'الفلوس المدفوعة لكل استفسار حقيقي', '✔'],
        ['نسبة النقر', 'تفاعل الإعلان مع الجمهور', '✔'],
        ['التكلفة لكل ألف ظهور', 'كفاءة الشراء من المنصة', '✔'],
        ['التحويل الفعلي', 'الرسائل اللي بقت تعامل حقيقي', 'نهاية الشهر']
      ].map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td class="c">' + esc(r[2]) + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      '<p class="mjd-p">تقرير أسبوعي مختصر + تقرير شهري كامل بأرقام مدير الإعلانات نفسه. أي رقم مش موجود في المنصة بيظهر «—» ومش بيتقدّر.</p>' +
      h2('٧', 'أتعاب إدارة الحملات') +
      '<div class="mjd-box gold"><b class="t">' + esc(basis) + '</b>' +
        '<div class="mjd-p" style="margin:0">الميزانية <b>' + egp(budget) + '</b>، وعدد الحملات <b><span class="num">' + camps + '</span></b>، فأتعاب الإدارة <b>' + egp(fee) + '</b>. ' +
        'القاعدة المعلنة: ' + money(mb.flatFeePerCampaign) + ' ج.م للحملة حتى 10 أيام لو إجمالي الميزانية حتى ' + money(mb.flatBudgetCeiling) +
        ' ج.م، وفوق كده <span class="num">20%</span> من إجمالي الميزانية. الميزانية نفسها منفصلة عن الأتعاب.</div>' +
      '</div>' +
      h2('٨', 'قبل التشغيل') +
      ul([
        'ربط الحساب الإعلاني بصلاحية كاملة للوكالة (Ads Manager) وتأكيد وسيلة الدفع قبل الإطلاق.',
        'اعتماد الكرييتف والنسخ قبل الإطلاق بيومين، وتثبيت مين بيرد على الرسائل وبنحسب الليد إزاي.'
      ]) +
      shotsHtml(['square2', 'services', 'post01'], '');

    return [cover({
      kind: 'PAID MEDIA · إعلانات ممولة', bg: 'square2', title: 'خطة إعلانات<br>ممولة',
      sub: 'حملات وميزانية واستهداف وقياس لـ ' + esc(cl.name) + ' — أتعاب الإدارة محسوبة بقاعدة مجال المعلنة.',
      meta: [
        ['العميل', esc(cl.name)],
        ['الميزانية', egp(budget)],
        ['المدة', '<span class="num">' + days + '</span> يومًا'],
        ['أتعاب الإدارة', egp(fee)]
      ], agency: a
    }), sheetsWrap(o, [p1, p2, p3])].join('');
  }

  var TEMPLATES = { contract: T_contract, quote: T_quote, ops: T_ops, buyer: T_buyer, ads: T_ads };

  /* ==========================================================================
     الواجهة
     ========================================================================== */
  function money2(v) { return n2(v).toLocaleString('en-US', { maximumFractionDigits: 0 }); }

  function defaultForm(type, clientId) {
    var cl = clientId ? clientById(clientId) : (S.clients || [])[0];
    var id = (cl && cl.id) || '';
    var fee = id ? feeOf(id) : { fee: 0 };
    var k = id ? (contractOf(id) || {}) : {};
    var f = {
      clientId: id,
      fee: fee.fee || 0, start: k.starts_on || isoToday(), months: 12,
      billing: n2(k.billing_day) || 1, notice: n2(k.notice_days) || 30,
      rep: '', repRole: '', addr: '', scope: '',
      pkg: true, items: {}, adNet: 0, campaigns: 2, valid: 14,
      month: isoToday().slice(0, 8) + '01', owner: '',
      budget: 15000, days: 30, objective: '', geo: 'القاهرة والجيزة', age: '21 – 50',
      persona: {
        name: 'العميل الأساسي', age: '25 – 45', gender: 'الكل', geo: 'القاهرة والجيزة',
        income: 'الطبقة المتوسطة العليا', day: '', pains: '', blockers: '', objections: '', answers: '',
        m1: '', m2: '', m3: ''
      }
    };
    if (type === 'buyer') {
      f.persona.pains = 'بيدور على براند بيثق فيه قبل ما يدفع|بيتأثر بشكل الحساب وردّه على الرسائل|محتاج يشوف شغل حقيقي مش كلام';
      f.persona.blockers = 'خايف يدفع في حاجة مش مثبتة|مش لاقي وقت يتابع حسابه|جرّب قبل كده ومطلعش نتيجة';
      f.persona.objections = 'غالي على كده|مش ضامن النتيجة|جربت وكالة قبل كده ومفيش فرق';
      f.persona.answers = 'السعر مقابل شغل موثّق بتقرير شهري|بنشتغل بخطة وأرقام مش وعود|هتشوف نفسك في التقرير الأول قبل ما تجدد';
    }
    if (type === 'ads') f.objective = 'تحويل الجمهور المهتم لاستفسارات حقيقية على الواتساب والرسائل، وبناء جمهور معيد للاستهداف.';
    return f;
  }

  function fld(label, inner, hint) {
    return '<div class="mjd-fld"><label>' + esc(label) + (hint ? ' <small>' + esc(hint) + '</small>' : '') + '</label>' + inner + '</div>';
  }
  function inp(key, val, type, attrs) {
    return '<input class="mjd-in" data-f="' + esc(key) + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>';
  }
  function clientSelect() {
    var opts = (S.clients || []).map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === S.form.clientId ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');
    return '<select class="mjd-sel" data-f="clientId">' + (opts || '<option value="">مفيش عملاء</option>') + '</select>';
  }

  function formContract() {
    var f = S.form, cl = clientById(f.clientId), fee = feeOf(f.clientId);
    var warn = '';
    if (cl && fee.contractFee > 0 && fee.clientFee !== fee.contractFee) {
      warn = '<div class="mjd-note"><b>الأتعاب جاية من العقد مش من كارت العميل:</b> العقد بيقول <span class="num">' + money2(fee.contractFee) +
        '</span> ج.م، وكارت العميل فيه <span class="num">' + money2(fee.clientFee) + '</span> ج.م. العقد هو اللي بيتحط في المستند.</div>';
    }
    var k = contractOf(f.clientId);
    return fld('العميل', clientSelect()) + warn +
      '<div class="mjd-row">' + fld('الأتعاب الشهرية (ج.م)', inp('fee', f.fee, 'number')) + fld('يوم الاستحقاق', inp('billing', f.billing, 'number', 'min="1" max="28"')) + '</div>' +
      '<div class="mjd-row">' + fld('تاريخ البداية', inp('start', f.start, 'date')) + fld('المدة (شهور)', inp('months', f.months, 'number', 'min="1"')) + '</div>' +
      '<div class="mjd-row">' + fld('الإخطار قبل الإنهاء (يوم)', inp('notice', f.notice, 'number', 'min="0"')) + fld('ممثل العميل', inp('rep', f.rep)) + '</div>' +
      '<div class="mjd-row">' + fld('صفة الممثل', inp('repRole', f.repRole)) + fld('عنوان العميل', inp('addr', f.addr)) + '</div>' +
      fld('نطاق الخدمات (سطر يتحط في العقد)', '<textarea class="mjd-ta" data-f="scope" placeholder="إدارة منصات التواصل وإعداد المحتوى والنشر والتقارير">' + esc(f.scope) + '</textarea>') +
      (k ? '<div class="mjd-note">العقد المسجّل للعميل: <b>' + esc(k.title || '') + '</b> — بيبدأ ' + esc(dayAr(k.starts_on)) + '</div>' : '') +
      '<div class="mjd-note">التمبلت مبني على هيكل عقود الخدمات الإعلانية المتعارف عليه في مصر (أطراف · نطاق · مدة · أتعاب · التزامات · سرية · ملكية فكرية · إنهاء · قانون واجب التطبيق · توقيعات). <b>مراجعة محامي مرة واحدة قبل أول استخدام حقيقي.</b></div>';
  }

  function formQuote() {
    var P = window.MAJAAL_PRICING, f = S.form;
    var cat = (P ? P.CATALOG : []).filter(function (c) {
      return c.price != null && c.code !== 'MB-001' && c.code !== 'AD-001';
    });
    var rows = cat.map(function (c) {
      var q = n2(f.items[c.code]);
      return '<div class="mjd-item"><div class="nm">' + esc(c.name) + '<small>' + esc(c.unit) + '</small></div>' +
        '<div class="pr">' + money2(c.price) + '</div>' +
        '<div class="mjd-step"><button data-step="' + esc(c.code) + '" data-d="-1">−</button><b>' + q + '</b><button data-step="' + esc(c.code) + '" data-d="1">+</button></div></div>';
    }).join('');
    var r = quoteFor(f);
    var tot = (r && r.ok) ? r.totals : null;
    return fld('العميل', clientSelect()) +
      '<div class="mjd-fld"><label>الباقة</label><div class="mjd-chips">' +
        '<button class="mjd-chip' + (f.pkg ? ' on' : '') + '" data-pkg="1">باقة FULL SOCIAL — ' + money2(P ? P.PACKAGE.price : 25000) + ' ج.م</button>' +
        '<button class="mjd-chip' + (!f.pkg ? ' on' : '') + '" data-pkg="0">بنود منفردة</button>' +
      '</div></div>' +
      '<div class="mjd-fld"><label>بنود إضافية <small>الزيادة فوق الباقة بتتحسب بسعر الكتالوج</small></label><div class="mjd-items">' + rows + '</div></div>' +
      '<div class="mjd-row">' + fld('ميزانية إعلانية صافية', inp('adNet', f.adNet, 'number', 'min="0" step="500"')) + fld('عدد الحملات', inp('campaigns', f.campaigns, 'number', 'min="0"')) + '</div>' +
      '<div class="mjd-row">' + fld('صلاحية العرض (يوم)', inp('valid', f.valid, 'number', 'min="1"')) + fld('يوم الاستحقاق', inp('billing', f.billing, 'number', 'min="1" max="28"')) + '</div>' +
      (tot ? '<div class="mjd-tot"><span>الإجمالي الشهري</span><b>' + money2(tot.grandTotal) + ' ج.م</b></div>' +
        '<div class="mjd-note">الأتعاب وحدها <b>' + money2(tot.services) + '</b> ج.م' + (tot.adNet > 0 ? ' + ميزانية إعلانية <b>' + money2(tot.adTotal) + '</b> ج.م (منها ' + money2(tot.adMarkup) + ' زيادة 20%)' : '') + '.</div>'
        : (r && r.error ? '<div class="mjd-err">' + esc(r.error) + '</div>' : ''));
  }

  function formOps() {
    var f = S.form;
    return fld('العميل', clientSelect()) +
      '<div class="mjd-row">' + fld('شهر الخطة', inp('month', f.month, 'date')) + fld('مسؤول الحساب', inp('owner', f.owner, 'text', 'placeholder="اسم المسؤول"')) + '</div>' +
      '<div class="mjd-note">الكميات والمنصات بتتسحب أوتوماتيك من كارت العميل وبلان الشهر.</div>';
  }

  function formBuyer() {
    var p = S.form.persona;
    return fld('العميل', clientSelect()) +
      '<div class="mjd-row">' + fld('اسم الشريحة', inp('persona.name', p.name)) + fld('السن', inp('persona.age', p.age)) + '</div>' +
      '<div class="mjd-row">' + fld('النطاق الجغرافي', inp('persona.geo', p.geo)) + fld('المستوى الاقتصادي', inp('persona.income', p.income)) + '</div>' +
      fld('الدوافع (افصل بينهم بـ |)', '<textarea class="mjd-ta" data-f="persona.pains">' + esc(p.pains) + '</textarea>') +
      fld('العقبات (افصل بـ |)', '<textarea class="mjd-ta" data-f="persona.blockers">' + esc(p.blockers) + '</textarea>') +
      fld('الاعتراضات (افصل بـ |)', '<textarea class="mjd-ta" data-f="persona.objections">' + esc(p.objections) + '</textarea>') +
      fld('الرد على كل اعتراض بنفس الترتيب (افصل بـ |)', '<textarea class="mjd-ta" data-f="persona.answers">' + esc(p.answers) + '</textarea>');
  }

  function formAds() {
    var f = S.form;
    return fld('العميل', clientSelect()) +
      '<div class="mjd-row">' + fld('الميزانية (ج.م)', inp('budget', f.budget, 'number', 'min="0" step="1000"')) + fld('المدة (يوم)', inp('days', f.days, 'number', 'min="1"')) + '</div>' +
      '<div class="mjd-row">' + fld('عدد الحملات', inp('campaigns', f.campaigns, 'number', 'min="1" max="3"')) + fld('السن', inp('age', f.age)) + '</div>' +
      fld('النطاق الجغرافي', inp('geo', f.geo)) +
      fld('الهدف', '<textarea class="mjd-ta" data-f="objective">' + esc(f.objective) + '</textarea>');
  }

  var FORMS = { contract: formContract, quote: formQuote, ops: formOps, buyer: formBuyer, ads: formAds };

  function renderHome() {
    var last = '';
    try { var l = JSON.parse(localStorage[LS_LAST] || 'null'); if (l && l.type) last = l.type; } catch (e) {}
    /* الترتيب اللي المستخدم قاله: عقد · عرض سعر · خطة تشغيل · باير بروبوزال · إعلانات */
    var cards = ['contract', 'quote', 'ops', 'buyer', 'ads'].map(function (k) {
      var t = TYPE[k];
      return '<button class="mjd-card" data-new="' + k + '"><i>' + esc(t.ic) + '</i><b>' + esc(t.ar) + '</b><small>' + esc(t.d) + '</small></button>';
    }).join('');
    var ncl = (S.clients || []).length;
    var nTxt = ncl === 1 ? 'عميل واحد' : (ncl === 2 ? 'عميلين' : (ncl ? ncl + ' عملاء' : ''));
    return '<div class="mjd-h"><b>المستندات</b><span>' + (S.loading ? 'بجيب العملاء…' : nTxt) + '</span></div>' +
      (S.err ? '<div class="mjd-err">' + esc(S.err) + '</div>' : '') +
      '<div class="mjd-grid">' + cards + '</div>' +
      '<button class="mjd-agency" data-agency="1"><b>بيانات الوكالة</b>' +
        '<small>الاسم القانوني · السجل التجاري · التليفونات — دي اللي بتطبع في كل عقد</small></button>' +
      (S.agNote ? '<div class="mjd-note"><b>' + esc(S.agNote) + '</b></div>' : '') +
      (last ? '<div class="mjd-note">آخر مستند فتحته: <b>' + esc((TYPE[last] || {}).ar || '') + '</b></div>' : '') +
      '<div class="mjd-note">كل مستند بيطلع بتمبلت مجال: كحلي وذهبي، خط Cairo، اللوجو، وصور من شغل المكتب. والطباعة بتطلع PDF مقاس A4.</div>';
  }

  /* ===== THE AGENCY'S OWN DETAILS WERE UNREACHABLE =====
     `saveAgency(patch)` was written and never called: no screen let anyone edit the legal name, the CR, the tax
     number or the phones, so every contract printed the hard-coded defaults for ever. This is the form, and the
     door to it sits on the documents home screen where the contract card is — not buried in settings.
     A blank field KEEPS what is already there: this is the name that prints on a contract, and an empty input must
     never write an empty value over it. */
  var AG_FIELDS = [
    ['legal',  'الاسم القانوني', 'شركة مجال أجنسي للدعاية والإعلان'],
    ['cr',     'السجل التجاري', ''],
    ['tax',    'الرقم الضريبي', ''],
    ['addr',   'العنوان', ''],
    ['phone',  'التليفونات (بينهم ·)', ''],
    ['site',   'الموقع الإلكتروني', ''],
    ['mail',   'الإيميل', ''],
    ['signer', 'اسم الموقّع', ''],
    ['role',   'صفة الموقّع', '']
  ];
  function agencyFormHTML() {
    var a = agency();
    return '<div class="mjd-wrap"><div class="mjd-h"><b>بيانات الوكالة</b><span>بتطبع في كل مستند جديد</span></div>' +
      '<div class="mjd-form">' + AG_FIELDS.map(function (f) {
        return fld(f[1], '<input class="mjd-in" data-ag="' + f[0] + '" value="' + esc(a[f[0]] || '') + '" placeholder="' + esc(f[2] || '') + '">');
      }).join('') +
      '<div class="mjd-note">الخانة الفاضية بتسيب القيمة اللي موجودة زي ما هي. المستندات اللي اتعملت قبل كده مش بتتغير.</div>' +
      '</div><div class="mjd-act"><button class="mjd-btn ghost" data-act="agback">رجوع</button>' +
      '<button class="mjd-btn" data-act="agsave">حفظ البيانات</button></div></div>';
  }

  function render() {
    if (S.agencyForm) return agencyFormHTML();
    if (S.type) {
      var t = TYPE[S.type];
      return '<div class="mjd-wrap"><div class="mjd-h"><b>' + esc(t.ar) + '</b><span>' + esc(t.d) + '</span></div>' +
        '<div class="mjd-form">' + (FORMS[S.type] ? FORMS[S.type]() : '') + '</div>' +
        '<div class="mjd-act"><button class="mjd-btn ghost" data-act="back">رجوع</button>' +
        '<button class="mjd-btn" data-act="make"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بجهّز…' : 'معاينة المستند') + '</button></div>' +
        (S.err ? '<div class="mjd-err">' + esc(S.err) + '</div>' : '') + '</div>';
    }
    return '<div class="mjd-wrap">' + renderHome() + '</div>';
  }

  function paint() {
    if (!S.root) return;
    if (document.getElementById('mjd-prev') && document.getElementById('mjd-prev').classList.contains('on')) return;
    S.root.innerHTML = render();
    wire();
  }

  function wire() {
    var r = S.root; if (!r) return;
    Array.prototype.forEach.call(r.querySelectorAll('[data-new]'), function (b) {
      b.onclick = function () {
        S.type = b.getAttribute('data-new');
        S.form = defaultForm(S.type);
        S.err = '';
        try { localStorage[LS_LAST] = JSON.stringify({ type: S.type }); } catch (e) {}
        paint();
      };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-agency]'), function (b) {
      b.onclick = function () { S.agencyForm = true; S.agNote = ''; paint(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-act="agback"]'), function (b) {
      b.onclick = function () { S.agencyForm = false; paint(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-act="agsave"]'), function (b) {
      b.onclick = function () {
        var patch = {};
        Array.prototype.forEach.call(r.querySelectorAll('[data-ag]'), function (i) {
          var v = String(i.value || '').trim();
          if (v) patch[i.getAttribute('data-ag')] = v;    /* blank keeps the current value */
        });
        saveAgency(patch);
        S.agencyForm = false;
        S.agNote = 'بيانات الوكالة اتحفظت — المستندات الجديدة هتطلع بيها';
        paint();
      };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-act="back"]'), function (b) {
      b.onclick = function () { S.type = ''; S.form = null; S.err = ''; paint(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-act="make"]'), function (b) {
      b.onclick = function () { make(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-pkg]'), function (b) {
      b.onclick = function () { S.form.pkg = b.getAttribute('data-pkg') === '1'; paint(); };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-step]'), function (b) {
      b.onclick = function () {
        var code = b.getAttribute('data-step'), d = n2(b.getAttribute('data-d'));
        S.form.items[code] = Math.max(0, n2(S.form.items[code]) + d);
        paint();
      };
    });
    Array.prototype.forEach.call(r.querySelectorAll('[data-f]'), function (el) {
      var key = el.getAttribute('data-f');
      var ev = (el.tagName === 'SELECT' || el.type === 'date') ? 'change' : 'input';
      el.addEventListener(ev, function () {
        var v = el.value;
        if (key.indexOf('persona.') === 0) { S.form.persona[key.slice(8)] = v; return; }
        if (key === 'clientId') {
          S.form.clientId = v;
          var fee = feeOf(v);
          S.form.fee = fee.fee || 0;
          var k = contractOf(v);
          if (k) { S.form.billing = n2(k.billing_day) || 1; S.form.notice = n2(k.notice_days) || 30; S.form.start = k.starts_on || S.form.start; }
          paint();
          return;
        }
        if (['fee', 'billing', 'months', 'notice', 'adNet', 'campaigns', 'valid', 'budget', 'days'].indexOf(key) >= 0) { S.form[key] = n2(v); return; }
        S.form[key] = v;
      });
    });
  }

  /* ---------- بناء المستند ---------- */
  function buildDoc() {
    var type = S.type, f = S.form;
    var cl = clientById(f.clientId) || { id: '', name: 'العميل', plan: [], platforms: [] };
    var d = {
      type: type, client: cl, contract: contractOf(cl.id), agency: agency(),
      no: docNo({ contract: 'C', quote: 'Q', ops: 'O', buyer: 'B', ads: 'A' }[type] || 'D'),
      date: dayAr(isoToday()), iso: isoToday(), f: f
    };
    if (type === 'quote') d.quote = quoteFor(f);
    var html = (TEMPLATES[type] || T_quote)(d);
    return { html: html, d: d };
  }

  function make() {
    if (!S.form.clientId) { S.err = 'اختار العميل الأول'; paint(); return; }
    S.busy = true; S.err = ''; paint();
    setTimeout(function () {
      try {
        var out = buildDoc();
        S.doc = out;
        openPreview(out);
      } catch (e) {
        S.err = 'مش قادر أبني المستند: ' + ((e && e.message) || e);
      }
      S.busy = false; paint();
    }, 20);
  }

  function openPreview(out) {
    var el = document.getElementById('mjd-prev');
    if (!el) return;
    var st = el.querySelector('#mjd-stage');
    st.innerHTML = out.html;
    el.classList.add('on');
    el.querySelector('.bar b').textContent = (TYPE[S.type] || {}).ar + ' — ' + (out.d.client.name || '');
    fit();
    st.scrollIntoView({ block: 'start' });
  }
  function fit() {
    var st = document.getElementById('mjd-stage'); if (!st) return;
    var w = (document.getElementById('mjd-prev') || {}).clientWidth || window.innerWidth;
    var s = Math.min(1, (w - 24) / 794);
    st.style.zoom = s;
  }
  function closePreview() {
    var el = document.getElementById('mjd-prev');
    if (el) el.classList.remove('on');
    paint();
  }
  function printDoc(mode) {
    if (!S.doc) return;
    var root = document.getElementById('mjd-print-root');
    if (!root) { root = document.createElement('div'); root.id = 'mjd-print-root'; document.body.appendChild(root); }
    root.innerHTML = S.doc.html;
    /* ===== الحجمين: A4 للورق، وموبايل لعرض الشاشة الضيق =====
       محمد طلب الخطة بحجمين. نفس المستند، كلاس واحد على body، وشيت تاني في @media print. */
    try { document.body.classList.toggle('mjd-phone', mode === 'phone'); } catch (e) {}
    document.body.classList.add('mjd-printing');
    try { window.print(); } catch (e) {}
    setTimeout(function () {
      document.body.classList.remove('mjd-printing');
      if (mode === 'phone') { try { document.body.classList.remove('mjd-phone'); } catch (e) {} }
    }, 1500);
  }

  function mount(rootEl) {
    S.root = rootEl;
    if (!document.getElementById('mjd-prev')) {
      var p = document.createElement('div');
      p.id = 'mjd-prev';
      p.innerHTML = '<div class="bar"><button data-pv="close">✕ رجوع</button><b>معاينة</b><button class="go" data-pv="print">طباعة / حفظ PDF</button><button class="go" data-pv="print-phone" title="نسخة بعرض الموبايل">طباعة موبايل</button></div>' +
        '<div class="scroll"><div id="mjd-stage"></div></div>';
      document.body.appendChild(p);
      p.querySelector('[data-pv="close"]').onclick = closePreview;
      p.querySelector('[data-pv="print"]').onclick = function(){ printDoc('a4'); };
      p.querySelector('[data-pv="print-phone"]').onclick = function(){ printDoc('phone'); };
      window.addEventListener('resize', fit);
    }
    if (!document.getElementById('mjd-print-root')) {
      var r = document.createElement('div'); r.id = 'mjd-print-root'; document.body.appendChild(r);
    }
    wire();
  }

  function back() {
    var pv = document.getElementById('mjd-prev');
    if (pv && pv.classList.contains('on')) { closePreview(); return true; }
    if (S.type) { S.type = ''; S.form = null; S.err = ''; paint(); return true; }
    return false;
  }

  window.MJ_DOCS = {
    render: render, mount: mount, ensure: ensure, back: back, print: printDoc,
    /* للاختبار والبناء بره المكتب */
    _set: function (clients, contracts) { S.clients = clients; S.contracts = contracts; },
    _open: function (type, clientId, patch) {
      S.type = type; S.form = defaultForm(type, clientId);
      if (patch) for (var k in patch) { if (k === 'persona') { for (var j in patch.persona) S.form.persona[j] = patch.persona[j]; } else S.form[k] = patch[k]; }
      return buildDoc();
    },
    _imgs: function (o) { for (var k in o) S.imgs[k] = o[k]; if (o.wm) S.imgs.wm = o.wm; },
    _type: function (k) { return TYPE[k]; }
  };
})();
