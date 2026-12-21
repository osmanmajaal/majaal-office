/* ============================================================
   معرفة مجال، كل قاعدة محمد قالها متسجلة جوه المكتب.
   محمد: «أي تعديل اتعمل أو أي معلومة صغيرة أو كبيرة أنا بديها لك لازم تتخزن جوه مجال».
   الصفحة بتقرا من majal_knowledge (القواعد) و majal_refs (المستندات المرجعية) لحظياً،
   فأي قاعدة بتتضاف من الواجهة أو من الداتابيز بتظهر من غير build.
   الإضافة والتعديل والإخفاء للمالك بس (RLS على الجدول)، والقراءة لكل الموظفين.
   ============================================================ */
(function(){
  'use strict';
  var K = window.MJ_KNOWLEDGE = window.MJ_KNOWLEDGE || {};

  var S = {
    rules: null, refs: null, loading: false, err: '',
    tab: 'rules', q: '', msg: '',
    busy: false, form: false, editId: '', draft: null,
    seeded: false, root: null
  };

  /* الأقسام وترتيبها. القسم الجديد بياخد ترتيب بعد آخر قسم. */
  var SECTIONS = [
    { name: 'قواعد الشغل العامة', order: 10 },
    { name: 'الكتابة واللغة', order: 20 },
    { name: 'التصميم والصور', order: 30 },
    { name: 'المحتوى والنشر', order: 40 },
    { name: 'التعامل مع العميل', order: 50 },
    { name: 'التشغيل والأسعار', order: 60 },
    { name: 'الجودة والمراجعة', order: 70 }
  ];
  var WHO = ['كل الفريق', 'التصميم والمحتوى', 'التشغيل', 'المستندات', 'المبيعات', 'الحسابات'];

  /* القواعد اللي محمد قالها، بتتحط مرة واحدة أول ما الصفحة تتفتح والجدول فاضي.
     كل سطر: القسم · الترتيب · العنوان · النص · المصدر · التاريخ · مين ملزم. */
  var SEED = [
    ['قواعد الشغل العامة', 1, 'أي معلومة أو تعديل بيتسجل هنا',
     'أي تعديل أو معلومة صغيرة أو كبيرة، للشغل أو للتشغيل، تتسجل في معرفة مجال جوه المكتب، مش في شات إنستنكت بس. ده أساس الشغل اللي بنبنيه.',
     'محمد عثمان، شات إنستنكت', '2026-12-21', 'كل الفريق'],
    ['قواعد الشغل العامة', 2, 'مفيش حاجة ناقصة تتعرض',
     '«ما تورينيش حاجه ناقصه». صفحة غلط أو ناقصة أسوأ من صفحة متأخرة. المستند أو البوست مبيتعرضش غير كامل: تصميم وكابشن ومسؤول وميعاد.',
     'محمد عثمان، شات إنستنكت', '2026-12-21', 'كل الفريق'],
    ['قواعد الشغل العامة', 3, 'الشغل بيتسلّم جوه المكتب',
     'أي تصميم أو مستند أو بلان بيتحط في شات الأجنت المسؤول جوه المكتب، مش في شات إنستنكت.',
     'محمد عثمان، شات إنستنكت', '2026-12-21', 'كل الفريق'],
    ['قواعد الشغل العامة', 4, 'قرارات متسقة وقت غيابه',
     'لما محمد يكون مش موجود، نكمّل كل الناقص وناخد أي قرار متسق مع اللي اتفقنا عليه، وبننفّذ. اللي محتاج قراره بيتجمّع ويتسأل مرة واحدة.',
     'محمد عثمان، شات إنستنكت', '2026-12-21', 'كل الفريق'],
    ['قواعد الشغل العامة', 5, 'خطوة واحدة في المرة',
     'في أي إعداد أو تعليمات تقنية (SQL أو دالة أو إعداد موبايل) بنمشي خطوة واحدة بس، بالشاشة والزرار واللينك.',
     'محمد عثمان، شات إنستنكت', '2026-12-21', 'كل الفريق'],

    ['الكتابة واللغة', 1, 'كلمة «فنان» ممنوعة',
     'كلمة «فنان» ممنوعة تماماً في أي نص. يُكتب «د. محمد زاهر».',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'المستندات'],
    ['الكتابة واللغة', 2, 'ممنوع الشرطة الطويلة',
     'ممنوع استخدام الشرطة الطويلة في أي نص بيتكتب لمحمد أو للعميل. البديل فاصلة أو نقطة.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'كل الفريق'],
    ['الكتابة واللغة', 3, 'الرسالة للعميل من محمد عثمان',
     'أي رسالة بتتبعت للعميل بتتكتب من محمد عثمان، ومبتوجهش للدكتور زاهر نفسه.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'المستندات'],
    ['الكتابة واللغة', 4, 'ثلاث كابشنز لكل بوست، بالإنجليزي',
     'كل بوست ليه ٣ كابشنز، كل واحد مكتوب لبلاتفورمه (فيسبوك وانستقرام وتيك توك). التلاتة بالإنجليزي.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['الكتابة واللغة', 5, 'أي اسم أو اقتباس ديني من مصدر',
     'أي اسم مؤسسة أو اقتباس ديني أو رقم آية بيتأكد من مصدر قبل ما يدخل مستند عميل. حصل خطأ قبل كده: «النمل» مكان «النحل».',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'المستندات'],
    ['الكتابة واللغة', 6, 'مفيش اسم «مؤسسة الميمين»',
     'اسم «مؤسسة الميمين / Al-Maimani Foundation» اتشال بالكامل. محمد مش عارفه ومش مهم.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'المستندات'],

    ['التصميم والصور', 1, 'ممنوع صور مولّدة بالذكاء الاصطناعي',
     'ممنوع أي صور مولّدة بالذكاء الاصطناعي في أي مستند أو تصميم.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['التصميم والصور', 2, 'ممنوع صور توضيحية أو سامبلز',
     'ممنوع أي صور توضيحية أو «سامبلز» مش من شغل العميل.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['التصميم والصور', 3, 'كل صورة من شغل العميل ومصدرها موثّق',
     'كل صورة في أي مستند لازم تكون من أعمال العميل الحقيقية، ومصدرها موثّق (لينك الموقع أو اسم الملف في مرفقاته).',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['التصميم والصور', 4, 'الصور تتقص على حدود العمل',
     'الصور تتقص على حدود العمل نفسه: ممنوع هوامش أو شرايط أو كروم صفحة ويب أو أوفرلاي فيديو (زرار تشغيل).',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['التصميم والصور', 5, 'نسبة قص متسقة',
     'كل صورة لازم يبقى ليها نسبة قص متسقة مع باقي الصور في نفس المستند.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],

    ['المحتوى والنشر', 1, 'ممنوع الستوريز',
     'ممنوع القصص (ستوريز) في خطة زاهر.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['المحتوى والنشر', 2, 'الخطة براندنج وإنجاجمنت، مش بيع',
     'الخطة براندنج وإنجاجمنت: ممنوع أسعار أو عروض أو خصومات أو أرقام تحويل.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['المحتوى والنشر', 3, 'بوست واحد في اليوم على ٢٠ يوم',
     'بوست واحد في اليوم على ٢٠ يوم، من ٢٨ ديسمبر ٢٠٢٦ إلى ١٦ يناير ٢٠٢٧. مش ٤ في اليوم.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['المحتوى والنشر', 4, 'نفس البوست على التلات بلاتفورمز',
     'نفس البوست بينشر على فيسبوك وانستقرام وتيك توك، مش ٣ بوستات.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى'],
    ['المحتوى والنشر', 5, 'مستند العميل أقل من ٢٨ صفحة',
     'مستند العميل أقل من ٢٨ صفحة. «السلايدز لما تبقى كتيره العميل مش هيبص عليها».',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'المستندات'],
    ['المحتوى والنشر', 6, 'تلات ملفات منفصلة',
     'الخطة بتتسلّم ٣ ملفات منفصلة مش ملف واحد: خطة العميل، الخطة الداخلية للتشغيل، والمطلوب من العميل.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'المستندات'],

    ['التعامل مع العميل', 1, 'موافقة العميل قبل النشر',
     'مفيش حاجة تتنشر قبل موافقة العميل. التعديلات تتعاد وتتبعت لحد ما يوافق.',
     'محمد عثمان، شات إنستنكت', '2026-12-15', 'التصميم والمحتوى'],
    ['التعامل مع العميل', 2, 'الشغل في جروب العميل على واتساب',
     'كل الشغل بيتسلم في جروب العميل على واتساب، والتعديلات بتترد هناك وبتتعاد.',
     'محمد عثمان، شات إنستنكت', '2026-12-15', 'التصميم والمحتوى'],
    ['التعامل مع العميل', 3, '٤٨ ساعة قبل النشر',
     'محتوى أي تاريخ نشر جاهز ومعتمد من العميل قبلها ٤٨ ساعة على الأقل.',
     'محمد عثمان، شات إنستنكت', '2026-12-15', 'التشغيل'],

    ['التشغيل والأسعار', 1, 'الأسعار من شيت أنس',
     'الأسعار بتتجيب من شيت أنس، وأي بند لسه مش متسعّر بياخد تقدير للسوق المصري يتعرض على محمد قبل ما يدخل عرض سعر.',
     'محمد عثمان، شات إنستنكت', '2026-12-18', 'التشغيل'],
    ['التشغيل والأسعار', 2, 'مفيش تشغيل قبل موافقة الحسابات',
     'مفيش تشغيل لعميل جديد قبل ما الحسابات تأكد إن الدفع وصل. العرض والسعر بيتصدروا الأول، وبعد الدفع العقد والفاتورة.',
     'محمد عثمان، شات إنستنكت', '2026-12-18', 'التشغيل'],
    ['التشغيل والأسعار', 3, 'المستندات من تيمبليتات مجال',
     'أي مستند لعميل بيتعمل من تيمبليت مجال الموحد: لوجو مجال، خط Cairo، صياغة مهنية، ومدعوم بالتصميم.',
     'محمد عثمان، شات إنستنكت', '2026-12-18', 'المستندات'],

    ['الجودة والمراجعة', 1, 'مراجعة مستقلة قبل التسليم',
     'أي مستند عميل بيتشاف بمراجعة مستقلة (مصادر، ملكية صور، أرقام) قبل التسليم، والملاحظات بتتحول لقواعد هنا.',
     'محمد عثمان، شات إنستنكت', '2026-12-21', 'المستندات'],
    ['الجودة والمراجعة', 2, 'التسليم بيتسجل في مكتبة الأعمال',
     'كل شغل بيتسلّم بيتسجل في مكتبة الأعمال تحت كود العميل، عشان يبقى مرجع للشغل الجاي.',
     'محمد عثمان، شات إنستنكت', '2026-12-21', 'التشغيل'],

    ['المحتوى والنشر', 7, 'الجدول مش أيام متصلة',
     'الجدول مش أيام متصلة: خمس أيام نشر في الأسبوع ويومين راحة، والشهر أربع أسابيع.',
     'محمد عثمان، ٢١ ديسمبر ٢٠٢٦', '2026-12-21', 'التصميم والمحتوى']
  ];

  /* المستندات المرجعية اللي بتتحط مرة واحدة. الحالة بتتغير لما الملف النهائي يترفع. */
  var SEED_REFS = [
    ['خطة التشغيل، نسخة العميل', 'a-zaher', 'زاهر', 16, 'pending', 'الملف اللي بيتقدم للعميل'],
    ['خطة التشغيل الداخلية، نسخة مجال', 'a-zaher', 'زاهر', 22, 'pending', 'نسخة التشغيل الداخلية بترتيب المشاهد'],
    ['المطلوب من زاهر', 'a-zaher', 'زاهر', 6, 'pending', 'الأسئلة والمطلوب من العميل']
  ];

  function esc(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /* محمد ممنوع عنده الشرطة الطويلة، وأي نص جاي من الداتا ممكن يكون فيها */
  function nd(s){ return String(s == null ? '' : s).replace(/\s*—\s*/g, '، ').replace(/\s*–\s*/g, '، '); }
  function sb(){ return window.SB || null; }
  function errText(e){
    if (!e) return '';
    var m = String((e && (e.message || e.error_description || e.hint)) || e);
    if (/relation .* does not exist|42P01/i.test(m)) return 'الجدول لسه مش متعمل في الداتابيز.';
    if (/row-level security|42501|permission denied/i.test(m)) return 'ده لصاحب المكتب بس.';
    return m;
  }
  function arDate(iso){
    if (!iso) return '';
    try {
      var d = new Date(String(iso).length <= 10 ? String(iso) + 'T00:00:00' : iso);
      return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch(e){ return String(iso); }
  }
  function today(){ return new Date().toISOString().slice(0, 10); }
  function newId(){ return 'kn-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function secOrder(name){
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].name === name) return SECTIONS[i].order;
    return 900;
  }

  /* ===================== قراءة ===================== */
  function load(force){
    if (S.loading) return;
    if (S.rules && S.refs && !force) return;
    var c = sb();
    if (!c){ S.err = 'مفيش اتصال بالسيرفر.'; return; }
    S.loading = true; S.err = '';
    Promise.all([
      c.from('majal_knowledge').select('*').eq('active', true)
        .order('section_order', { ascending: true }).order('item_order', { ascending: true }).limit(500),
      c.from('majal_refs').select('*').eq('active', true)
        .order('sort_order', { ascending: true }).limit(200)
    ]).then(function(res){
      var a = res[0] || {}, b = res[1] || {};
      if (a.error) S.err = errText(a.error);
      else S.rules = a.data || [];
      if (b.error) S.err = S.err || errText(b.error);
      else S.refs = b.data || [];
      S.loading = false;
      if (!S.err && !(S.rules || []).length && !S.seeded) seedAll();
      repaint();
    }, function(e){
      S.err = errText(e); S.loading = false; repaint();
    });
  }

  /* أول مرة: القواعد والمستندات بتتسجل. لو مش المالك، الـRLS بيرفض وبنقولها بصراحة. */
  function seedAll(){
    var c = sb(); if (!c) return;
    S.seeded = true;
    var rows = SEED.map(function(r, n){
      return { id: 'kn-' + (n + 1), section: r[0], section_order: secOrder(r[0]), item_order: r[1],
               title: r[2], body: r[3], source: r[4], source_at: r[5], applies_to: r[6], active: true };
    });
    var refs = SEED_REFS.map(function(r, n){
      return { id: 'rf-' + (n + 1), title: r[0], client_code: r[1], client_name: r[2], pages: r[3],
               status: r[4], note: r[5], sort_order: (n + 1) * 10, active: true };
    });
    c.from('majal_knowledge').insert(rows).then(function(r){
      if (r && r.error){ S.msg = 'مقدرتش أسجّل القواعد الأساسية: ' + errText(r.error); }
      else { S.msg = 'اتسجلت ' + rows.length + ' قاعدة أساسية'; }
      return c.from('majal_refs').insert(refs);
    }).then(function(r){
      if (r && r.error && !S.msg) S.msg = errText(r.error);
      S.rules = null; S.refs = null; S.loading = false; load(true);
    }, function(){ S.loading = false; repaint(); });
  }

  /* ===================== واجهة ===================== */
  function sectionsOf(list){
    var out = [], seen = {};
    (list || []).forEach(function(r){
      var k = String(r.section || '');
      if (!k || seen[k]) return;
      seen[k] = 1; out.push({ name: k, order: Number(r.section_order || 900) });
    });
    return out.sort(function(a, b){ return a.order - b.order; });
  }
  function match(r, q){
    if (!q) return true;
    var hay = [r.title, r.body, r.source, r.applies_to, r.section].join(' ').toLowerCase();
    return hay.indexOf(q.toLowerCase()) >= 0;
  }
  function rulesHtml(){
    var q = String(S.q || '').trim();
    var list = (S.rules || []).filter(function(r){ return match(r, q); });
    if (!list.length) return '<div class="kn-empty"><b>' + (q ? 'مفيش قاعدة فيها «' + esc(q) + '»' : 'مفيش قواعد متسجلة لسه') + '</b></div>';
    return sectionsOf(list).map(function(sec){
      var items = list.filter(function(r){ return String(r.section) === sec.name; });
      return '<section class="kn-sec">' +
        '<h3 class="kn-h">' + esc(nd(sec.name)) + '<i>' + items.length + '</i></h3>' +
        items.map(function(r){
          return '<article class="kn-it">' +
            '<b class="kn-t">' + esc(nd(r.title)) + '</b>' +
            '<p class="kn-b">' + esc(nd(r.body)) + '</p>' +
            '<div class="kn-meta">' +
              (r.source ? '<span class="kn-src">' + esc(nd(r.source)) + '</span>' : '') +
              (r.source_at ? '<span class="kn-dt">' + esc(arDate(r.source_at)) + '</span>' : '') +
              (r.applies_to ? '<span class="kn-who">ملزم: ' + esc(nd(r.applies_to)) + '</span>' : '') +
            '</div>' +
            (isOwner() === false ? '' :
            '<div class="kn-act">' +
              '<button type="button" data-kn="edit" data-id="' + esc(r.id) + '">تعديل</button>' +
              '<button type="button" data-kn="hide" data-id="' + esc(r.id) + '">إخفاء</button>' +
            '</div>') +
          '</article>';
        }).join('') +
      '</section>';
    }).join('');
  }
  function refsHtml(){
    var rows = S.refs || [];
    if (!rows.length) return '<div class="kn-empty"><b>مفيش مستندات مرجعية لسه</b>المستندات بتتحط هنا بعد ما النسخة النهائية تخلص.</div>';
    return rows.map(function(r){
      var st = String(r.status || 'pending');
      var badge = st === 'ready' ? '<span class="kn-badge ok">جاهز</span>'
                : st === 'final' ? '<span class="kn-badge ok">النسخة النهائية</span>'
                : '<span class="kn-badge wait">قيد التسليم</span>';
      return '<article class="kn-it kn-ref">' +
        '<div class="kn-ref-top"><b class="kn-t">' + esc(nd(r.title)) + '</b>' + badge + '</div>' +
        '<div class="kn-meta">' +
          (r.client_name ? '<span class="kn-who">' + esc(nd(r.client_name)) + '</span>' : '') +
          (r.pages ? '<span class="kn-dt">' + esc(r.pages) + ' صفحة</span>' : '') +
          (r.note ? '<span class="kn-src">' + esc(nd(r.note)) + '</span>' : '') +
        '</div>' +
        ((r.file_path || r.url) ? '<button type="button" class="kn-link" data-kn="open" data-id="' + esc(r.id) + '">افتح الملف</button>' : '') +
      '</article>';
    }).join('');
  }
  function formHtml(){
    var d = S.draft || {};
    var secOpts = SECTIONS.map(function(s){
      return '<option value="' + esc(s.name) + '"' + (d.section === s.name ? ' selected' : '') + '>' + esc(s.name) + '</option>';
    }).join('');
    var whoOpts = WHO.map(function(w){
      return '<option value="' + esc(w) + '"' + (d.applies_to === w ? ' selected' : '') + '>' + esc(w) + '</option>';
    }).join('');
    return '<div class="kn-form">' +
      '<div class="kn-fh"><b>' + (S.editId ? 'تعديل قاعدة' : 'قاعدة جديدة') + '</b>' +
        '<button type="button" class="kn-x" data-kn="cancel">✕</button></div>' +
      '<label class="kn-l">القسم<select data-kn="f-section">' + secOpts + '</select></label>' +
      '<label class="kn-l">العنوان<input type="text" data-kn="f-title" value="' + esc(nd(d.title)) + '" placeholder="مثال: ممنوع الشرطة الطويلة"></label>' +
      '<label class="kn-l">القاعدة<input type="text" data-kn="f-body" value="' + esc(nd(d.body)) + '" placeholder="نص القاعدة زي ما محمد قالها"></label>' +
      '<label class="kn-l">المصدر<input type="text" data-kn="f-source" value="' + esc(nd(d.source)) + '" placeholder="محمد عثمان، شات إنستنكت"></label>' +
      '<label class="kn-l">التاريخ<input type="date" data-kn="f-date" value="' + esc(d.source_at || today()) + '"></label>' +
      '<label class="kn-l">مين ملزم بيها<select data-kn="f-who">' + whoOpts + '</select></label>' +
      '<div class="kn-frow">' +
        '<button type="button" class="kn-save" data-kn="save"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بيسجّل…' : 'سجّل القاعدة') + '</button>' +
        '<button type="button" data-kn="cancel">إلغاء</button>' +
      '</div>' +
    '</div>';
  }
  function isOwner(){
    try { if (typeof window.__mjIsOwner === 'function') return !!window.__mjIsOwner(); } catch(e){}
    return null;   /* مش عارف: بنعرض الزراير والـRLS هو اللي بيقول */
  }
  function headHtml(){
    var n = (S.rules || []).length;
    return '<div class="kn-head">' +
      '<div class="kn-sub"><b>' + (n ? n + ' قاعدة متسجلة' : 'لسه مفيش قواعد') + '</b>، بتتقرأ قبل أي شغل جديد.</div>' +
      '<div class="kn-tabs">' +
        '<button type="button" class="' + (S.tab === 'rules' ? 'on' : '') + '" data-kn="tab" data-t="rules">القواعد</button>' +
        '<button type="button" class="' + (S.tab === 'refs' ? 'on' : '') + '" data-kn="tab" data-t="refs">المستندات المرجعية</button>' +
      '</div>' +
    '</div>';
  }

  function render(){
    var h = headHtml();
    if (S.msg) h += '<div class="kn-msg">' + esc(nd(S.msg)) + '</div>';
    if (S.err) h += '<div class="kn-empty"><b>مش قادر أجيب المعرفة</b>' + esc(nd(S.err)) + '</div>';
    else if (S.loading && !S.rules) h += '<div class="kn-empty">بجيب القواعد…</div>';
    else if (S.tab === 'refs') h += '<div id="kn-body">' + refsHtml() + '</div>';
    else {
      h += '<div class="kn-tools">' +
        '<input type="search" data-kn="q" value="' + esc(S.q) + '" placeholder="دوّر في القواعد…">' +
        (isOwner() === false ? '' : '<button type="button" class="kn-add" data-kn="add">+ قاعدة</button>') +
      '</div>';
      if (S.form) h += formHtml();
      h += '<div id="kn-body">' + rulesHtml() + '</div>';
    }
    return h;
  }

  function repaint(){
    if (S.root && document.body.contains(S.root)) S.root.innerHTML = render();
  }

  function bodyOnly(){
    var el = S.root && S.root.querySelector('#kn-body');
    if (el) el.innerHTML = rulesHtml();
  }

  /* ===================== كتابة ===================== */
  function save(){
    var c = sb(); if (!c || S.busy) return;
    var root = S.root; if (!root) return;
    function val(k){ var el = root.querySelector('[data-kn="' + k + '"]'); return el ? String(el.value || '').trim() : ''; }
    var section = val('f-section'), title = val('f-title'), body = val('f-body');
    if (!title || !body){ S.msg = 'العنوان والقاعدة مطلوبين'; repaint(); return; }
    var row = { section: section, section_order: secOrder(section), item_order: 900,
                title: title, body: body, source: val('f-source') || 'محمد عثمان',
                source_at: val('f-date') || today(), applies_to: val('f-who') || 'كل الفريق', active: true };
    S.busy = true; repaint();
    var p;
    if (S.editId){ row.id = S.editId; row.updated_at = new Date().toISOString();
      p = c.from('majal_knowledge').update(row).eq('id', S.editId); }
    else { row.id = newId(); row.created_at = new Date().toISOString();
      p = c.from('majal_knowledge').insert(row); }
    p.then(function(r){
      S.busy = false;
      if (r && r.error){ S.msg = errText(r.error); repaint(); return; }
      S.msg = S.editId ? 'اتعدلت' : 'اتسجلت القاعدة';
      S.form = false; S.editId = ''; S.draft = null;
      S.rules = null; load(true);
    }, function(e){ S.busy = false; S.msg = errText(e); repaint(); });
  }

  function hide(id){
    var c = sb(); if (!c || !id) return;
    S.busy = true;
    c.from('majal_knowledge').update({ active: false }).eq('id', id).then(function(r){
      S.busy = false;
      if (r && r.error){ S.msg = errText(r.error); repaint(); return; }
      S.msg = 'اتخفت من القايمة، ولسه متسجلة في الداتابيز';
      S.rules = (S.rules || []).filter(function(x){ return String(x.id) !== String(id); });
      repaint();
    }, function(e){ S.busy = false; S.msg = errText(e); repaint(); });
  }

  function edit(id){
    var row = (S.rules || []).filter(function(x){ return String(x.id) === String(id); })[0];
    if (!row) return;
    S.editId = String(id); S.draft = row; S.form = true; S.tab = 'rules'; repaint();
  }

  /* الملفات في باكت خاص، فاللينك بيتعمل لحظة الفتح (ساعة واحدة) */
  function openFile(id){
    var c = sb(); if (!c) return;
    var row = (S.refs || []).filter(function(x){ return String(x.id) === String(id); })[0];
    if (!row) return;
    if (row.url){ try { window.open(row.url, '_blank', 'noopener'); } catch(e){} return; }
    var path = String(row.file_path || '');
    if (!path) return;
    S.busy = true;
    c.storage.from('office-files').createSignedUrl(path, 3600).then(function(r){
      S.busy = false;
      if (r && r.error){ S.msg = errText(r.error); repaint(); return; }
      var u = (r && r.data && (r.data.signedUrl || r.data.signedURL)) || '';
      if (u){ try { window.open(u, '_blank', 'noopener'); } catch(e){} }
    }, function(e){ S.busy = false; S.msg = errText(e); repaint(); });
  }

  /* ===================== ربط ===================== */
  K.mount = function(root){
    S.root = root;
    if (root.__knWired) return;
    root.__knWired = true;
    root.addEventListener('click', function(ev){
      var t = ev.target.closest('[data-kn]');
      if (!t || !root.contains(t)) return;
      var act = t.getAttribute('data-kn');
      if (act === 'tab'){ S.tab = t.getAttribute('data-t'); S.form = false; repaint(); return; }
      if (act === 'add'){ S.form = true; S.editId = ''; S.draft = null; repaint(); return; }
      if (act === 'cancel'){ S.form = false; S.editId = ''; S.draft = null; repaint(); return; }
      if (act === 'save'){ save(); return; }
      if (act === 'hide'){ hide(t.getAttribute('data-id')); return; }
      if (act === 'edit'){ edit(t.getAttribute('data-id')); return; }
      if (act === 'open'){ openFile(t.getAttribute('data-id')); return; }
    });
    root.addEventListener('input', function(ev){
      var t = ev.target;
      if (t && t.getAttribute && t.getAttribute('data-kn') === 'q'){ S.q = String(t.value || ''); bodyOnly(); }
    });
  };
  K.render = function(){ return render(); };
  K.__seed = SEED;
  K.ensure = function(){ load(false); };

  /* ستايل الصفحة، جوه نفس هوية المكتب (كحلي وذهبي) */
  if (!document.getElementById('kn-style')){
    var st = document.createElement('style');
    st.id = 'kn-style';
    st.textContent = [
      '#dr-body .kn-head{padding:2px 2px 10px}',
      '#dr-body .kn-title{display:flex;align-items:baseline;gap:8px;font-family:var(--fh);font-weight:800;font-size:17px;color:#f3f7fd;-webkit-text-fill-color:#f3f7fd}',
      '#dr-body .kn-title i{font-style:normal;font-size:11px;font-weight:700;color:#e6b64c;background:rgba(230,182,76,.14);border-radius:999px;padding:2px 8px}',
      '#dr-body .kn-sub{font-size:11.5px;line-height:1.7;color:#9fb2c9;margin-top:4px}',
      '#dr-body .kn-tabs{display:flex;gap:7px;margin-top:11px}',
      '#dr-body .kn-tabs button{flex:1;padding:9px 6px;border-radius:11px;border:1px solid rgba(255,255,255,.13);background:#0d1e36;color:#c8d6e6;font-family:var(--fh);font-size:12.5px;font-weight:700}',
      '#dr-body .kn-tabs button.on{background:linear-gradient(180deg,#e6b64c,#c9932c);color:#0b1f3a;border-color:transparent}',
      '#dr-body .kn-tools{display:flex;gap:7px;margin:10px 0}',
      '#dr-body .kn-tools input{flex:1;min-width:0;background:#0d1e36;border:1px solid rgba(255,255,255,.13);border-radius:11px;padding:9px 11px;color:#eef4fc;font-family:var(--fb);font-size:12.5px}',
      '#dr-body .kn-add{white-space:nowrap;background:rgba(230,182,76,.16);border:1px solid rgba(230,182,76,.45);color:#e6b64c;border-radius:11px;padding:9px 12px;font-family:var(--fh);font-weight:800;font-size:12.5px}',
      '#dr-body .kn-sec{background:#12233f;border:1px solid rgba(255,255,255,.13);border-radius:14px;padding:11px 13px;margin-bottom:11px}',
      '#dr-body .kn-h{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-family:var(--fh);font-size:13.5px;font-weight:800;color:#e6b64c;-webkit-text-fill-color:#e6b64c}',
      '#dr-body .kn-h i{font-style:normal;font-size:10.5px;color:#9fb2c9;background:rgba(255,255,255,.07);border-radius:999px;padding:1px 7px}',
      '#dr-body .kn-it{padding:10px 0;border-top:1px solid rgba(255,255,255,.08)}',
      '#dr-body .kn-it:first-of-type{border-top:0;padding-top:0}',
      '#dr-body .kn-t{display:block;font-family:var(--fh);font-size:13px;font-weight:800;color:#f3f7fd;-webkit-text-fill-color:#f3f7fd;margin-bottom:4px}',
      '#dr-body .kn-b{margin:0;font-size:12.5px;line-height:1.75;color:#c8d6e6;-webkit-text-fill-color:#c8d6e6}',
      '#dr-body .kn-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}',
      '#dr-body .kn-meta span{font-size:10.5px;color:#8fa4bf;background:rgba(255,255,255,.05);border-radius:8px;padding:2px 7px}',
      '#dr-body .kn-meta .kn-who{color:#e6b64c;background:rgba(230,182,76,.12)}',
      '#dr-body .kn-act{display:flex;gap:6px;margin-top:8px}',
      '#dr-body .kn-act button{background:transparent;border:1px solid rgba(255,255,255,.14);color:#9fb2c9;border-radius:9px;padding:4px 10px;font-family:var(--fh);font-size:11px}',
      '#dr-body .kn-form{background:#0d1e36;border:1px solid rgba(230,182,76,.35);border-radius:14px;padding:12px;margin:8px 0 12px}',
      '#dr-body .kn-fh{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px}',
      '#dr-body .kn-fh b{font-family:var(--fh);font-size:13px;color:#e6b64c}',
      '#dr-body .kn-x{background:transparent;border:0;color:#9fb2c9;font-size:15px}',
      '#dr-body .kn-l{display:block;margin-bottom:8px;font-family:var(--fh);font-size:11px;color:#9fb2c9}',
      '#dr-body .kn-l input,#dr-body .kn-l select{width:100%;margin-top:4px;background:#0a1a30;border:1px solid rgba(255,255,255,.13);border-radius:10px;padding:9px 10px;color:#eef4fc;font-family:var(--fb);font-size:12.5px}',
      '#dr-body .kn-frow{display:flex;gap:7px;margin-top:4px}',
      '#dr-body .kn-save{flex:1;background:linear-gradient(180deg,#e6b64c,#c9932c);color:#0b1f3a;border:0;border-radius:11px;padding:10px;font-family:var(--fh);font-weight:800;font-size:12.5px}',
      '#dr-body .kn-frow button:not(.kn-save){background:transparent;border:1px solid rgba(255,255,255,.14);color:#9fb2c9;border-radius:11px;padding:10px 14px;font-family:var(--fh);font-size:12px}',
      '#dr-body .kn-empty{background:#12233f;border:1px solid rgba(255,255,255,.13);border-radius:14px;padding:18px 14px;text-align:center;color:#9fb2c9;font-size:12.5px;line-height:1.8}',
      '#dr-body .kn-empty b{display:block;color:#f3f7fd;font-family:var(--fh);font-size:13px;margin-bottom:5px}',
      '#dr-body .kn-msg{background:rgba(47,191,113,.12);border:1px solid rgba(47,191,113,.4);color:#7fe0a8;border-radius:11px;padding:8px 11px;font-size:12px;margin-bottom:9px}',
      '#dr-body .kn-ref-top{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '#dr-body .kn-badge{font-size:10px;font-weight:800;border-radius:999px;padding:2px 8px;white-space:nowrap}',
      '#dr-body .kn-badge.ok{background:rgba(47,191,113,.16);color:#7fe0a8}',
      '#dr-body .kn-badge.wait{background:rgba(240,162,58,.16);color:#f0a23a}',
      '#dr-body .kn-link,#dr-body button.kn-link{display:inline-block;margin-top:9px;background:rgba(230,182,76,.15);border:1px solid rgba(230,182,76,.55);color:#e6b64c;-webkit-text-fill-color:#e6b64c;border-radius:10px;padding:7px 14px;font-family:var(--fh);font-weight:800;font-size:12px;text-decoration:none;line-height:1.2}',
      '#dr-body button.kn-link:active{background:rgba(230,182,76,.28)}'
    ].join('\n');
    document.head.appendChild(st);
  }
})();
