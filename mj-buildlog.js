/* ============================================================================
   mj-buildlog.js — «سجل البناء» جوه المكتب
   ----------------------------------------------------------------------------
   صفحة واحدة، ملف مستقل، مش بتلمس أي حاجة موجودة.
   محمد طلبها ٢٥ ديسمبر ١٥:١٠: كل اللي اتبنى بينه وبين سند من ٢٣ لـ٢٥ ديسمبر
   يبقى جوه المكتب، واضح ومقروء على الموبايل، وصادق: اللي مش شغال مكتوب عليه
   إنه مش شغال، مش متسجل إنه تم.

   التوصيل: سطر واحد في index.html قبل mj-boot.js:
     <script defer src="mj-buildlog.js?v=BUILD"></script>

   المدخل: صف في قايمة ☰ (الموقع)، وصف في ☰ بتاع الصفحة. الاتنين بيتحقنوا
   وقت الفتح، فمفيش أي تعديل على ملفات الشل.

   الحالة: 'ok' = اتنشر على الموقع واتقاس · 'wip' = شغال عليه ·
           'you' = مستني قرارك.
   ============================================================================ */
(function () {
  'use strict';
  if (window.MJ_BUILDLOG) return;

  var V = 'blg-3';

  /* ---------------------------------------------------------------- البيانات
     كل بند: t = جملة واحدة بلغته · v = النسخة اللي نزل فيها (أو '' لو مش بيلد)
     s = الحالة. مفيش بند متخترع: كل واحد له نسخة في version.json أو commit
     في الريبو، أو مذكور بالاسم في الشات.                                */
  var DAYS = [
    {
      key: 'd25', label: 'النهاردة', date: 'الجمعة ٢٥ ديسمبر', short: '٢٥ ديسمبر',
      items: [
        { t: 'تاب الليدز كان بيقع وهو بيرسم بسبب خطأ في الكود [[STATE_LABEL]] — بقى يفتح.', v: '2.0.52–2.0.56', s: 'ok' },
        { t: 'شريط واحد تحت مش اتنين، والتاب المضيء بقى من مصدر واحد.', v: '2.0.54', s: 'ok' },
        { t: 'إضاءة المكتب اتظبطت (كان المكتب ضلمة الساعة ١٢ الظهر).', v: '2.0.52–2.0.56', s: 'ok' },
        { t: 'الأسماء رجعت فوق رؤوس الموظفين.', v: '2.0.57', s: 'ok' },
        { t: 'ألوان اللبس اتفرّقت بين الكراكترز.', v: '2.0.58–2.0.61', s: 'you' },
        { t: 'الأعداد بقت حقيقية لكل موظف (وليد ٦٠ · أنس ٣٥ · محمد عثمان ٣٢ · مش متعين ٧٬٨٧٣).', v: '2.0.64', s: 'ok' },
        { t: 'الكاميرا بقت جوّه الأوضة — ما بقتش تطلع لفراغ أبيض لما تعمل بان.', v: '2.0.48', s: 'ok' },
        { t: 'الفتحة بقت من فوق، والأرضية اللي كانت ناقصة بقت موجودة.', v: '2.0.50', s: 'ok' },
        { t: 'حارس على مستوى الأوضة بيمنع الكاميرا تعدّي الحيطة.', v: '2.0.51', s: 'ok' },
        { t: 'الأجسام بقت بتتحمّل في ٨ ثواني كحد أقصى — ٢٩ جسم حقيقي مش مانيكان رمادي.', v: '2.0.49', s: 'ok' },
        { t: 'التخزين: ٤٥ ملف (٢٥ جسم + ٢٠ وش) ≈ ٢٫٩٦ ميجا بتتحمّل مرة وتتخزن، والفتحة اللي بعدها ٤٠ ملف.', v: '2.0.42', s: 'ok' },
        { t: 'الوش اللي كان بيرجع ٤٠٤ [[photo_head.webp]] اتصلح — شريف نبيل بقى له وش.', v: '2.0.43', s: 'ok' },
        { t: 'وقت الرسالة بقى على سطر لوحده في الشات، مش جوه الرسالة.', v: '2.0.44', s: 'ok' },
        { t: 'مسار التصميم بقى بالقالب الحقيقي — من الطلب للرندر للرفع للتسليم في ٣ دقايق، مرة واحدة كاملة.', v: '2.0.62–2.0.72', s: 'ok' },
        { t: 'كارت الليد بقى بيقول مين وآخر أكشن، والتحديد بالجملة والتعيين شغالين.', v: '2.0.65–2.0.77', s: 'ok' },
        { t: 'صلاحيات الفلوس: ٩ من ١٠ أدوار كانوا بيشوفوا كل الفلوس — اتقفلت لصاحب صلاحية الفلوس بس.', v: 'داتابيز', s: 'ok' },
        { t: 'شريط الموافقة: موافق / تعديل / ارفض — و«ابعت للعميل» مش بيظهر قبل الموافقة.', v: 'متحقق', s: 'ok' },
        { t: 'مكتبة التدريب: مادتين (صوت + ١١ كارت PDF) اترفعوا واتوزعوا على ٥ من فريق السيلز.', v: 'داتابيز', s: 'ok' },
        { t: 'الصفحة بتقول ٢٫٠٧٧ وملف النسخة بيقول ٢٫٠٧٦ — الفرق نافذة كاش ١٠ دقايق، ولسه بيتصلح.', v: 'مفتوح', s: 'wip' },
        { t: 'الرجوع من جروب الشات ما بيرجعش لقايمة المحادثات — بتفضل جوّه الجروب.', v: 'مفتوح', s: 'wip' },
        { t: 'الجلسة بتقع لوحدها وترجع لشاشة الدخول، وبترجع تاني بعد إعادة تحميل.', v: 'مفتوح', s: 'wip' },
        { t: 'مفيش طريقة تمسح موظف من جوه المكتب — الإضافة شغالة والمسح مش موجود.', v: 'مفتوح', s: 'wip' }
      ],
      outside: [
        { t: 'ريمونتاج فيديو دريم التاني (النسيج) — v2 والحدّ بين البلور والصورة بقى ناعم.', s: 'you' },
        { t: 'بوستات زاهر التاني والتالت والرابع والخامس اتسلّموا، ومستنيين رأيك فيهم.', s: 'you' },
        { t: 'دفعة ليدز ١٨: ٣٠ صف، ٢٩ رقم مصري، واقفة مستنية قرارك تتبعت من أنهي رقم.', s: 'you' }
      ]
    },
    {
      key: 'd24', label: 'امبارح', date: 'الخميس ٢٤ ديسمبر', short: '٢٤ ديسمبر',
      items: [
        { t: 'الشخصيات كانت ناقصة أجسامها (بدائية) — ٢٩ من ٢٩ بقوا كاملين.', v: '1.9.5', s: 'ok' },
        { t: 'القعدة بقت بقاعدة الكعب الأول: الكعب على الأرض والكرسي تحت.', v: '1.9.3', s: 'ok' },
        { t: 'شبكة تصادم على الأوضة كلها — محدش بيعدّي في التربيزة ولا الحيطة.', v: '1.9.1–1.9.2', s: 'ok' },
        { t: 'اللافتات والأسماء فوق المكاتب رجعوا.', v: '1.9.6', s: 'ok' },
        { t: 'قياس المشي: مفيش مسار مسدود (noRoute ٠) وأقل مسافة بين اتنين ٧٫٣ م.', v: '1.9.7–1.9.8', s: 'ok' },
        { t: 'المكتبين المتلاصقين (مصطفى وسيف) اتبعدوا عن الحيطة.', v: '1.9.9', s: 'ok' },
        { t: 'الحاجز الزجاجي: اللي ورا الزجاج مش جوّه حيطة.', v: '2.0.0', s: 'ok' },
        { t: 'سيد طلع من الزجاج ووقف جنب البوفيه.', v: '2.0.1', s: 'ok' },
        { t: 'الموظف وهو قاعد بقى بيكتب على المكتب (typing).', v: '2.0.2', s: 'ok' },
        { t: 'الراس كانت باصصة لورا عند ٢٨ جسم — سلسلة تصليحات من 2.0.3 لـ2.0.41، ولسه ما اتأكدتش بالعين.', v: '2.0.3–2.0.41', s: 'wip' },
        { t: 'الكاست ما كانش بيتحمّل في جلسة الوكيل (المتصفح بيقول 3g) — اتصلح.', v: '2.0.4–2.0.5', s: 'ok' },
        { t: 'اللي بيمشي بيتلف على مشيته، ومحدش يلخبطه.', v: '2.0.7', s: 'ok' },
        { t: 'سيد كان بيمشي بالمشقلب — اتلفّ صح.', v: '2.0.9–2.0.11', s: 'ok' },
        { t: 'الحركة بقت باينة (كان بيمشي من غير ما تبان خطوة).', v: '2.0.13', s: 'ok' },
        { t: 'زاوية الراس سالب ٠٫٦ وبلان الوش بحماية.', v: '2.0.17', s: 'wip' },
        { t: 'المؤخرة على الكرسي مش في الهوا.', v: '2.0.18', s: 'ok' }
      ],
      outside: [
        { t: 'فيديو دريم — ريمونتاج كامل بنفس الإنترو والأوترو واللوجو، ٤٥ ثانية، ١٠٨٠×١٩٢٠.', s: 'you' },
        { t: 'بوست زاهر التالت: لقاء تلفزيوني بالعرض، دقيقة و٢٠ ثانية، بصوت د. زاهر.', s: 'you' },
        { t: 'بوست زاهر الرابع (طبق ملوّن) والخامس (ريل تفاصيل المنتج).', s: 'you' }
      ]
    },
    {
      key: 'd23', label: 'أول امبارح', date: 'الأربعاء ٢٣ ديسمبر', short: '٢٣ ديسمبر',
      items: [
        { t: 'سند بقى ظاهر في قايمة الشات، مش مستخبي ورا الفلتر.', v: '1.7.83', s: 'ok' },
        { t: 'الكاميرا بقت تتظبط من برّه بـ [[__camSet]]، فاللقطات بقت على نفس الزاوية.', v: '1.7.84', s: 'ok' },
        { t: 'الجسم رجع مكانه بعد ما كان اترفع زيادة.', v: '1.7.86', s: 'ok' },
        { t: 'الرجلين على الأرض: أرضية الأوضة على سالب ٢٫٥ سم مش صفر — القياس كان غلط مش الكود.', v: '1.7.90–1.7.91', s: 'ok' },
        { t: 'دوران الكرسي اتظبط (كان بيلف الجسم مش الكرسي).', v: '1.7.93', s: 'ok' },
        { t: 'الجزمة على البلاط لكل الطاقم — ٢٦ جسم بالقياس مش بالعين.', v: '1.7.95', s: 'ok' },
        { t: 'الحيطة الزجاجية (glassRun) — الفتحة اللي كانت بتدخّل الناس جوّه الحيطة.', v: '1.7.99', s: 'ok' },
        { t: 'اللافتات رجعت، وإسلام اتظبط مكانه.', v: '1.8.0', s: 'ok' }
      ],
      outside: [
        { t: 'تقرير إعلانات دريم — ديسمبر ١–٢٣: نسخة موبايل ١٨ صفحة ونسخة لابتوب ٩ سلايدات.', s: 'you' },
        { t: 'ملف PDF: ليه ريبلت بيسحب فوق ١٠٠ دولار في الشهر، ومقارنة بجيت هاب وسبيس.', s: 'you' },
        { t: 'ريل زاهر الأول — تعريف بالدكتور، دقيقة و٢٠ ثانية، بصوته.', s: 'you' }
      ]
    }
  ];

  var ST = {
    ok:  { l: 'اتسلّم',      c: '#2fbf71' },
    wip: { l: 'شغال عليه',   c: '#f0a23a' },
    you: { l: 'مستني قرارك', c: '#e6b64c' }
  };

  /* ------------------------------------------------------------------ الستايل */
  var CSS = ''
  + '#blg{position:fixed;inset:0;z-index:2147483600;background:#08182c;color:#eef4fc;'
  + 'display:none;flex-direction:column;direction:rtl;text-align:right;'
  + "font-family:'Cairo','Tajawal','Almarai','SF Arabic','Noto Sans Arabic',Tahoma,Arial,sans-serif;"
  + '-webkit-font-smoothing:antialiased;overscroll-behavior:contain}'
  + '#blg.on{display:flex}'
  + '#blg *{box-sizing:border-box}'
  /* الهيدر */
  + '#blg-hd{flex:0 0 auto;display:flex;direction:rtl;align-items:center;gap:10px;padding:10px 12px;'
  + 'background:linear-gradient(180deg,#0e2340,#0b1f3a);border-bottom:1px solid rgba(230,182,76,.28);'
  + 'padding-top:calc(10px + env(safe-area-inset-top,0px))}'
  + '#blg-back{width:38px;height:38px;flex:0 0 auto;border-radius:12px;border:1px solid rgba(230,182,76,.35);'
  + 'background:rgba(230,182,76,.08);color:#e6b64c;line-height:1;display:grid;place-items:center;cursor:pointer;padding:0}'
  + '#blg-hd .tt{flex:1;min-width:0}'
  + '#blg-hd .tt b{display:block;font-size:16px;font-weight:800;letter-spacing:.2px}'
  + '#blg-hd .tt span{display:block;font-size:11px;color:#8fa4bf;margin-top:2px}'
  + '#blg-hd .mk{width:34px;height:34px;border-radius:10px;flex:0 0 auto;display:grid;place-items:center;'
  + 'background:rgba(230,182,76,.12);border:1px solid rgba(230,182,76,.35);color:#e6b64c;font-size:15px}'
  /* الملخص */
  + '#blg-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;padding:11px 12px 9px;flex:0 0 auto}'
  + '#blg-sum .bx{background:#0e2340;border:1px solid rgba(255,255,255,.08);'
  + 'border-radius:13px;padding:8px 3px;text-align:center;overflow:hidden}'
  + '#blg-sum .bx b{display:block;font-size:17px;font-weight:800;line-height:1.15}'
  + '#blg-sum .bx span{display:block;font-size:9px;color:#8fa4bf;margin-top:2px;white-space:nowrap}'
  + '#blg-sum .bx.g b{color:#e6b64c}#blg-sum .bx.o b{color:#2fbf71}#blg-sum .bx.w b{color:#f0a23a}#blg-sum .bx.y b{color:#e6b64c}'
  /* الفلتر */
  + '#blg-fl{display:flex;gap:7px;padding:0 12px 10px;flex:0 0 auto;overflow-x:auto;scrollbar-width:none}'
  + '#blg-fl::-webkit-scrollbar{display:none}'
  + '#blg-fl button{flex:0 0 auto;padding:7px 12px;border-radius:999px;font-size:12px;font-weight:700;'
  + 'background:#0b1f3a;color:#a9bbd2;border:1px solid rgba(255,255,255,.10);cursor:pointer}'
  + '#blg-fl button.on{background:rgba(230,182,76,.14);color:#e6b64c;border-color:rgba(230,182,76,.45)}'
  /* الجسم */
  + '#blg-bd{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 12px calc(28px + env(safe-area-inset-bottom,0px))}'
  + '.blg-day{margin-top:6px}'
  + '.blg-dh{position:sticky;top:0;z-index:2;display:flex;align-items:baseline;gap:8px;padding:10px 2px 8px;'
  + 'background:linear-gradient(180deg,#08182c 70%,rgba(8,24,44,0))}'
  + '.blg-dh b{font-size:14px;font-weight:800;color:#e6b64c}'
  + '.blg-dh span{font-size:11.5px;color:#8fa4bf}'
  + '.blg-dh i{margin-inline-start:auto;font-style:normal;font-size:10.5px;color:#8fa4bf;'
  + 'border:1px solid rgba(255,255,255,.10);border-radius:999px;padding:2px 8px}'
  + '.blg-it{background:#0e2340;border:1px solid rgba(255,255,255,.07);border-radius:14px;'
  + 'padding:11px 12px;margin-bottom:8px;border-inline-start:3px solid #1b3357}'
  + '.blg-it.ok{border-inline-start-color:#2fbf71}'
  + '.blg-it.wip{border-inline-start-color:#f0a23a}'
  + '.blg-it.you{border-inline-start-color:#e6b64c}'
  + '.blg-top{display:flex;align-items:center;gap:7px;margin-bottom:5px}'
  + '.blg-st{font-size:10.5px;font-weight:800;display:inline-flex;align-items:center;gap:4px}'
  + '.blg-st i{width:6px;height:6px;border-radius:50%;display:inline-block}'
  + '.blg-v{margin-inline-start:auto;font-size:10px;color:#a9bbd2;border:1px solid rgba(230,182,76,.30);'
  + 'background:rgba(230,182,76,.07);border-radius:6px;padding:1.5px 6px;font-family:ui-monospace,Menlo,Consolas,monospace;'
  + 'direction:ltr;unicode-bidi:isolate;white-space:nowrap}'
  + '.blg-t{margin:0;font-size:13.5px;line-height:1.62;color:#eaf1f9;font-weight:500}'
  + '.blg-c{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px;color:#cfe0f5;'
  + 'background:rgba(255,255,255,.06);border-radius:5px;padding:0 4px;unicode-bidi:isolate;direction:ltr;display:inline-block}'
  + '.blg-v.nv{font-family:inherit;color:#8fa4bf;border-color:rgba(255,255,255,.14);background:rgba(255,255,255,.03);letter-spacing:.2px}'
  + '.blg-sep{display:flex;align-items:center;gap:8px;margin:14px 2px 8px;font-size:11.5px;color:#8fa4bf}'
  + '.blg-sep:before,.blg-sep:after{content:"";height:1px;background:rgba(255,255,255,.09);flex:1}'
  + '.blg-out{background:#0b1f3a;border:1px dashed rgba(230,182,76,.28);border-radius:14px;padding:10px 12px;margin-bottom:8px}'
  + '.blg-out .oh{font-size:11px;color:#e6b64c;font-weight:800;margin-bottom:7px;display:flex;gap:6px;align-items:center}'
  + '.blg-out .ohs{font-weight:800}'
  + '.blg-out ul{margin:0;padding-inline-start:16px}'
  + '.blg-out li{font-size:12.5px;line-height:1.65;color:#dbe6f5;margin-bottom:5px}'
  + '.blg-out li:last-child{margin-bottom:0}'
  + '#blg-note{margin:16px 2px 0;font-size:11px;line-height:1.7;color:#8fa4bf;border-top:1px solid rgba(255,255,255,.08);padding-top:10px}'
  + '#blg-note b{color:#a9bbd2}'
  + '#blg-empty{display:none;padding:26px 8px;text-align:center;color:#8fa4bf;font-size:12.5px}'
  /* صفوف المدخل */
  + '.blg-dr-row{display:flex;align-items:center;gap:10px;width:100%;background:none;border:0;'
  + 'border-bottom:1px solid rgba(255,255,255,.07);padding:13px 4px;color:#eef4fc;font:inherit;'
  + 'font-size:13.5px;font-weight:700;text-align:right;cursor:pointer}'
  + '.blg-dr-row .d{width:8px;height:8px;border-radius:50%;background:#e6b64c;flex:0 0 auto;'
  + 'box-shadow:0 0 0 3px rgba(230,182,76,.16)}'
  + '.blg-dr-row .c{margin-inline-start:auto;color:#8fa4bf;font-size:16px}'
  + '.blg-pgrow{display:flex;align-items:center;gap:10px;width:100%;background:none;border:0;'
  + 'border-top:1px solid rgba(255,255,255,.08);padding:13px 14px;color:#eef4fc;font:inherit;'
  + 'font-size:13px;font-weight:700;text-align:right;cursor:pointer}'
  + '.blg-pgrow span.i{color:#e6b64c}'
  + '.blg-pgrow span.c{margin-inline-start:auto;color:#8fa4bf}';

  function injectCSS() {
    if (document.getElementById('blg-css')) return;
    var st = document.createElement('style');
    st.id = 'blg-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }

  var counts = { ok: 0, wip: 0, you: 0 };
  DAYS.forEach(function (d) {
    d.items.forEach(function (i) { counts[i.s] = (counts[i.s] || 0) + 1; });
    (d.outside || []).forEach(function (i) { counts[i.s] = (counts[i.s] || 0) + 1; });
  });

  /* [[token]] = كود أو اسم لاتيني بيتعزل عن العربي عشان ما يتلخبطش في الاتجاه */
  function rich(t) {
    return esc(t).replace(/\[\[([^\]]+)\]\]/g, function (_, x) {
      return '<code class="blg-c" dir="ltr">' + x + '</code>';
    });
  }
  function itemHTML(it) {
    var st = ST[it.s] || ST.ok;
    var isVer = /^[0-9]/.test(String(it.v || ''));
    return '<article class="blg-it ' + it.s + '">'
      + '<div class="blg-top">'
      + '<span class="blg-st" style="color:' + st.c + '"><i style="background:' + st.c + '"></i>' + st.l + '</span>'
      + (it.v ? '<span class="blg-v' + (isVer ? '' : ' nv') + '">' + esc(it.v) + '</span>' : '')
      + '</div>'
      + '<p class="blg-t">' + rich(it.t) + '</p>'
      + '</article>';
  }

  function build() {
    var html = '';
    DAYS.forEach(function (d) {
      html += '<section class="blg-day" data-day="' + d.key + '">'
        + '<div class="blg-dh"><b>' + esc(d.label) + '</b><span>' + esc(d.date) + '</span>'
        + '<i>' + ar(d.items.length) + ' بند</i></div>'
        + d.items.map(function (it) { return itemHTML(it); }).join('');
      if (d.outside && d.outside.length) {
        var same = d.outside.every(function (o) { return o.s === d.outside[0].s; });
        var hst = ST[d.outside[0].s] || ST.ok;
        html += '<div class="blg-outwrap" data-s="' + (same ? d.outside[0].s : 'mixed') + '">'
          + '<div class="blg-sep">وكمان — برّه المكتب</div>'
          + '<div class="blg-out"><div class="oh">◆ تسليمات تانية في نفس اليوم'
          + (same ? '<span class="ohs" style="color:' + hst.c + '">· ' + hst.l + '</span>' : '')
          + '</div><ul>'
          + d.outside.map(function (o) {
              var st = ST[o.s] || ST.ok;
              return '<li>' + rich(o.t)
                + (same ? '' : ' <span style="color:' + st.c + ';font-size:10.5px;font-weight:800">· ' + st.l + '</span>')
                + '</li>';
            }).join('')
          + '</ul></div></div>';
      }
      html += '</section>';
    });
    html += '<div id="blg-empty">مفيش بند بالحالة دي في التلات أيام.</div>';
    html += '<div id="blg-note"><b>إزاي تقرا الحالة:</b> «اتسلّم» يعني النسخة نزلت على الموقع واتقاست — مش يعني إنك وافقت عليها. '
      + '«شغال عليه» يعني لسه بيتصلح. «مستني قرارك» يعني الشغل جاهز ومستني رأيك أو اختيارك. '
      + 'مفيش بند هنا من غير نسخة في version.json أو commit في الريبو أو ذكر بالاسم في الشات.</div>';
    return html;
  }

  var page = null, curFilter = 'all';

  function applyFilter() {
    if (!page) return;
    Array.prototype.forEach.call(page.querySelectorAll('.blg-it'), function (el) {
      var s = el.className.split(' ')[1];
      el.style.display = (curFilter === 'all' || s === curFilter) ? '' : 'none';
    });
    Array.prototype.forEach.call(page.querySelectorAll('.blg-dh i'), function (el) {
      el.style.display = (curFilter === 'all') ? '' : 'none';
    });
    Array.prototype.forEach.call(page.querySelectorAll('.blg-outwrap'), function (el) {
      var ds = el.getAttribute('data-s') || 'mixed';
      el.style.display = (curFilter === 'all' || ds === curFilter) ? '' : 'none';
    });
    Array.prototype.forEach.call(page.querySelectorAll('.blg-day'), function (sec) {
      var vis = Array.prototype.some.call(sec.querySelectorAll('.blg-it'), function (el) { return el.style.display !== 'none'; });
      var out = sec.querySelector('.blg-outwrap');
      var outVis = !!(out && out.style.display !== 'none');
      sec.style.display = (vis || outVis) ? '' : 'none';
    });
    var any = Array.prototype.some.call(page.querySelectorAll('.blg-it'), function (el) { return el.style.display !== 'none'; })
      || Array.prototype.some.call(page.querySelectorAll('.blg-outwrap'), function (el) { return el.style.display !== 'none'; });
    var em = page.querySelector('#blg-empty');
    if (em) em.style.display = any ? 'none' : 'block';
  }

  function close() {
    if (!page) return;
    page.classList.remove('on');
    document.body.style.overflow = '';
    try { window.removeEventListener('popstate', onPop, true); } catch (e) {}
    openFlag = false;
  }

  var openFlag = false, pushed = false;
  function onPop(e) {
    if (!openFlag) return;
    try { e.stopImmediatePropagation(); } catch (er) {}
    close();
  }

  function open() {
    injectCSS();
    if (!page) {
      page = document.createElement('div');
      page.id = 'blg';
      page.setAttribute('dir', 'rtl');
      page.innerHTML = '<div id="blg-hd">'
        + '<button id="blg-back" aria-label="رجوع"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>'
        + '<div class="tt"><b>سجل البناء</b><span>٢٣ – ٢٥ ديسمبر · اللي اتبنى بينك وبيني</span></div>'
        + '<div class="mk">✦</div>'
        + '</div>'
        + '<div id="blg-sum">'
        + '<div class="bx g"><b>' + ar(counts.ok + counts.wip + counts.you) + '</b><span>بند</span></div>'
        + '<div class="bx o"><b>' + ar(counts.ok) + '</b><span>اتسلّم</span></div>'
        + '<div class="bx w"><b>' + ar(counts.wip) + '</b><span>شغال عليه</span></div>'
        + '<div class="bx y"><b>' + ar(counts.you) + '</b><span>مستني قرارك</span></div>'
        + '</div>'
        + '<div id="blg-fl">'
        + '<button data-f="all" class="on">الكل</button>'
        + '<button data-f="ok">اتسلّم</button>'
        + '<button data-f="wip">شغال عليه</button>'
        + '<button data-f="you">مستني قرارك</button>'
        + '</div>'
        + '<div id="blg-bd">' + build() + '</div>';
      document.body.appendChild(page);

      page.querySelector('#blg-back').addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation(); close();
      });
      page.querySelector('#blg-fl').addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-f]') : null;
        if (!b) return;
        curFilter = b.getAttribute('data-f');
        Array.prototype.forEach.call(page.querySelectorAll('#blg-fl button'), function (x) {
          x.classList.toggle('on', x === b);
        });
        applyFilter();
      });
    }
    page.classList.add('on');
    document.body.style.overflow = 'hidden';
    openFlag = true;
    try {
      history.pushState({ mjblg: 1 }, '');
      pushed = true;
      window.addEventListener('popstate', onPop, true);
    } catch (e) {}
  }

  /* ------------------------------------------------------- مدخل قايمة ☰ */
  function drawerRow() {
    var body = document.getElementById('dr-body');
    if (!body) return;
    if (body.querySelector('.blg-dr-row')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'blg-dr-row';
    b.innerHTML = '<span class="d"></span><span>سجل البناء</span><span class="c">‹</span>';
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      try {
        var dc = document.getElementById('dr-close');
        if (dc) dc.click();
      } catch (er) {}
      open();
    });
    body.appendChild(b);
  }

  /* -------------------------------------------- مدخل ☰ بتاع أي صفحة */
  function pageSettingsRow() {
    var sheet = document.getElementById('v5-pgset-sheet');
    if (!sheet) return;
    var wrap = sheet.querySelector('.pg-wrap') || sheet;
    if (wrap.querySelector('.blg-pgrow')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'blg-pgrow';
    b.innerHTML = '<span class="i">✦</span><span>سجل البناء</span><span class="c">‹</span>';
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var x = sheet.querySelector('[data-pgclose]');
      if (x) x.click(); else sheet.remove();
      open();
    });
    wrap.appendChild(b);
  }

  function watch() {
    try {
      var mo = new MutationObserver(function (muts) {
        var need = false;
        for (var i = 0; i < muts.length; i++) {
          var t = muts[i].target;
          if (!t || !t.id) continue;
          if (t.id === 'dr-body') need = true;
          if (t.id === 'v5-pgset-sheet' || (t.parentNode && t.parentNode.id === 'v5-pgset-sheet')) need = true;
        }
        if (need) { drawerRow(); pageSettingsRow(); }
      });
      mo.observe(document.body, { childList: true, subtree: true });
      /* أول فتحة: الدرج والشيت بيتعملوا بعد بوت الشل */
      setInterval(function () { drawerRow(); pageSettingsRow(); }, 1500);
    } catch (e) {}
  }

  window.MJ_BUILDLOG = {
    open: open,
    close: close,
    days: DAYS,
    counts: counts,
    version: V
  };

  function boot() {
    injectCSS();
    watch();
    drawerRow();
    pageSettingsRow();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
