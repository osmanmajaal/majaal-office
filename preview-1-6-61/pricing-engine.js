/* ==========================================================================
   MAJAAL | محرك تسعير حتمي للسوشيال ميديا
   --------------------------------------------------------------------------
   كل الأسعار والقواعد منقولة حرفيًا من شيت "MAJAAL_Social_Media_اسعار الخدمات3":
     - ورقة 01-كتالوج الأسعار  → CATALOG
     - ورقة 02-باقة فول سوشيال  → PACKAGE
     - ورقة 04-نطاقات الخدمات   → RULES وملاحظات البنود
   مفيش أي سعر أو تقدير من بره الشيت. أي بند مالوش سعر في الشيت بيرجع في
   قائمة "غير مسعّر" ومش بيتحسب في الإجمالي.

   دالة واحدة للاستخدام:  priceQuote(needs) → نتيجة فيها بنود وتوتال.
   الدالة حتمية (pure): نفس الاحتياجات = نفس النتيجة دايمًا، مفيش تخمين.

   الاستخدام في Node:
     const { priceQuote } = require('./pricing-engine.js');
   الاستخدام في المتصفح: الملف بيتحمّل كسكربت وبيسيب globalThis.MAJAAL_PRICING
   ========================================================================== */
'use strict';

const MAJAAL_PRICING = (function () {

  /* ---------------------------------------------------------------------
     1) نموذج البيانات — الكتالوج (ورقة 01)
     price = null معناه البند مش مسعّر في الشيت (مفيش سعر وحدة).
     --------------------------------------------------------------------- */
  const CATALOG = [
    { code: 'SM-001', name: 'إدارة Meta (Facebook + Instagram)', unit: 'شهري', price: 3000,
      note: 'إدارة الحسابين وجدولة ونشر المحتوى المعتمد. السعر ثابت بغض النظر عن عدد قطع المحتوى. لا تشمل الرد على الرسائل والتعليقات أو خدمة العملاء.' },
    { code: 'SM-002', name: 'إدارة منصة إضافية بنفس المحتوى', unit: 'للمنصة / شهري', price: 1000,
      note: 'نشر نفس المحتوى المعتمد على منصة إضافية خارج حزمة Meta.' },
    { code: 'SM-003', name: 'إعداد وتهيئة حسابات حزمة Meta', unit: 'مرة واحدة', price: 500,
      note: 'إعداد Facebook وInstagram معًا بسعر إجمالي واحد.' },
    { code: 'SM-004', name: 'إعداد وتهيئة حساب منصة أخرى', unit: 'للمنصة / مرة واحدة', price: 500,
      note: '500 جنيه لكل منصة إضافية.' },
    { code: 'MP-001', name: 'إعداد الخطة التسويقية الشهرية', unit: 'شهري', price: 3000,
      note: 'تشمل الأهداف والجمهور والمنصات والحملات والعروض وتوزيع الميزانية وجدول المحتوى ومواعيد النشر. تقويم المحتوى جزء من الخطة وليس بندًا مستقلًا.' },
    { code: 'CP-001', name: 'Static Post كامل', unit: 'للقطعة', price: 500,
      note: 'فكرة وكتابة وتصميم وكابشن وهاشتاجات وتسليم جاهز للنشر.' },
    { code: 'CP-002', name: 'Carousel Post', unit: 'للمنشور (حتى 5 شرائح)', price: 1000, extraSlidePrice: null,
      note: 'فكرة وكتابة وتوزيع الشرائح وتصميم وكابشن وهاشتاجات. سعر الشرائح الإضافية غير محدد بعد.' },
    { code: 'CP-003', name: 'Reel Editing – مونتاج فقط', unit: 'للريل', price: 500,
      note: 'من خامات يوفرها العميل. مدة الريل 30–60 ثانية، وبحد أقصى تعديلين.' },
    { code: 'PH-001', name: 'يوم تصوير بالموبايل شامل إنتاج الريلز', unit: 'لليوم – حتى 6 ريلز مكتملة', price: 6000,
      note: 'يشمل يوم التصوير بالموبايل ومونتاج وإخراج حتى 6 ريلز مكتملة.' },
    { code: 'PH-002', name: 'يوم تصوير بكاميرا احترافية شامل إنتاج الريلز', unit: 'لليوم – حتى 6 ريلز مكتملة', price: 12000,
      note: 'يشمل يوم التصوير بكاميرا احترافية ومونتاج وإخراج حتى 6 ريلز مكتملة.' },
    { code: 'PH-003', name: 'Product Photography', unit: 'للصورة النهائية الجاهزة', price: 100,
      note: '100 جنيه للصورة النهائية. رسوم يوم التصوير 6,000 أو 12,000 تُحسب منفصلة عند الحاجة.' },
    { code: 'CP-007', name: 'Story كاملة', unit: 'للقصة', price: 250,
      note: 'فكرة وكتابة وتصميم وتسليم جاهز للنشر.' },
    { code: 'MB-001', name: 'Media Buying – إدارة حملة إعلانية', unit: 'للحملة (حتى 10 أيام)', price: 3500,
      rule: 'mediaBuying',
      note: '3,500 جنيه للحملة إذا كانت الميزانية الإعلانية الإجمالية حتى 20,000 جنيه. إذا تجاوزت الميزانية 20,000 جنيه، أتعاب الإدارة 20% من إجمالي الميزانية. ميزانية الإعلان منفصلة.' },
    { code: 'AD-001', name: 'ميزانية الإعلان (Ad Spend)', unit: 'حسب الميزانية والمدة', price: null,
      rule: 'passThrough',
      note: 'ليست أتعاب وكالة. تضاف زيادة 20% على الميزانية الصافية (14% ضريبة + 6% رسوم إدارية).' }
  ];

  const CATALOG_BY_CODE = {};
  CATALOG.forEach(function (i) { CATALOG_BY_CODE[i.code] = i; });

  /* ---------------------------------------------------------------------
     2) الباقة (ورقة 02) — 25,000 شهريًا، والكميات المشمولة جواها
     --------------------------------------------------------------------- */
  const PACKAGE = {
    code: 'PKG-FULL-SOCIAL',
    name: 'باقة FULL SOCIAL MEDIA',
    price: 25000,
    unit: 'شهريًا',
    includes: { 'SM-001': 1, 'MP-001': 1, 'CP-003': 8, 'CP-001': 8, 'CP-002': 4, 'MB-001': 2 },
    includesLabels: [
      'إدارة Meta (Facebook + Instagram)',
      'الخطة التسويقية الشهرية (تشمل تقويم المحتوى)',
      '8 ريلز مونتاج من خامات العميل',
      '8 Static Posts',
      '4 Carousel Posts (حتى 5 شرائح لكل منشور)',
      'حملتان إعلانيتان (حتى 10 أيام لكل حملة) مع تقارير أسبوعية'
    ],
    notIncluded: 'لا تشمل: ميزانية الإعلان وزيادة 20%، التصوير، إعداد الحسابات لأول مرة، الحملات الإضافية، أو أي محتوى يتجاوز الكميات المحددة.'
  };

  /* ---------------------------------------------------------------------
     3) القواعد الرقمية (ورقة 01 + 04 + ملاحظات الباقة)
     --------------------------------------------------------------------- */
  const RULES = {
    adMarkupRate: 0.20,       // زيادة على الميزانية الصافية
    adTaxRate: 0.14,          // 14% ضريبة
    adAdminRate: 0.06,        // 6% رسوم إدارية
    mediaBuying: {
      flatFeePerCampaign: 3500,   // أتعاب الحملة
      flatBudgetCeiling: 20000,   // لحد 20,000 إجمالي ميزانية
      revenueShareRate: 0.20,     // فوق كده: 20% من إجمالي الميزانية
      maxCampaignDays: 10         // 14 يوم تحتاج اتفاق منفصل
    },
    shooting: { maxReelsPerDay: 6 },
    carousel: { includedSlides: 5 },
    reelEditingUnit: 500          // قيمة المونتاج المشمول في الباقة لكل ريل
  };

  /* بنود معروفة إنها مش مسعّرة في الشيت — بتظهر "غير مسعّر" مع السبب */
  const UNPRICED_CATALOG = [
    { code: 'PRG-001', label: 'البرمجة والكودنج', qty: 1,
      reason: 'محمد لسه ما عملش تسعير للبرمجة والكودنج. البند مالوش كود ولا سعر في الكتالوج، ومش هيتحسب في الإجمالي لحد ما يتسعّر.' },
    { code: 'TT-SC-001', label: 'إدارة TikTok وSnapchat', qty: 1,
      reason: 'الشيت بيقول إنهم كانوا هدية في العرض السابق ولم يُسعّروا. مفيش سعر ليهم في الكتالوج.' }
  ];

  /* ---------------------------------------------------------------------
     4) أدوات مساعدة
     --------------------------------------------------------------------- */
  function money(x) { return Math.round((Number(x) + Number.EPSILON) * 100) / 100; }
  function num(x) { const v = Number(x); return isFinite(v) ? v : 0; }
  function fmt(x) {
    const v = money(x);
    return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function fmtEGP(x) { return fmt(x) + ' ج.م'; }

  /* ---------------------------------------------------------------------
     5) الدالة الأساسية
     ---------------------------------------------------------------------
     needs = {
       usePackage: boolean,                 // هل باقة 25,000 مطبقة
       items: [{code, qty, slides?}],       // احتياج العميل الكامل (أكواد + كميات)
       adBudgetNet: number,                 // الميزانية الإعلانية الصافية (بالجنيه)
       campaigns: number,                   // عدد الحملات (اختياري لو MB-001 موجود)
       reelsShotByMajaal: boolean,          // هل مجال هي اللي تصوّر الريلز
       reelsGear: 'mobile' | 'camera',      // نوع التصوير (إجباري لو reelsShotByMajaal)
       unpriced: ['PRG-001' | {label, qty, reason}]  // بنود غير مسعّرة يطلبها العميل
     }

     ملاحظات على المدخلات:
     - items هي احتياج العميل الكامل. لو الباقة مطبقة، الباقة بتغطي الكميات
       المشمولة فيها، وأي زيادة بتتسعّر من الكتالوج.
     - CP-003 (الريلز): لو reelsShotByMajaal=true، الكمية في CP-003 بتبقى
       "عدد الريلز اللي مجال هتصورها"، والمحرك بيحولها لأيام تصوير
       (ceil(عدد الريلز ÷ 6)) ويخصم المونتاج المشمول في الباقة (500 × عدد
       الريلز المستبدلة بحد أقصى 8).
     - AD-001 لو دخل في items، الكمية بتُقرأ كالميزانية الصافية بالجنيه.
     - الشرائح الزيادة فوق 5 في Carousel بترجع "غير مسعّر" — مفيش سعر مخترع.
     --------------------------------------------------------------------- */
  function priceQuote(needs) {
    const n = needs || {};

    if (!Array.isArray(n.items)) {
      return { ok: false, error: 'items مطلوبة: مصفوفة من {code, qty}.' };
    }
    const shootMajaal = n.reelsShotByMajaal === true;
    if (shootMajaal && n.reelsGear !== 'mobile' && n.reelsGear !== 'camera') {
      return { ok: false, error: "reelsGear مطلوب لما مجال هي اللي تصوّر: 'mobile' أو 'camera'." };
    }

    const main = run(n, n.usePackage === true);
    if (!main.ok) return main;

    // مقارنة: نفس الاحتياجات لو اشتُريت منفردة بدون باقة (زي F14/F15 في شيت الباقة)
    if (n.usePackage === true) {
      const solo = run(n, false);
      if (solo.ok) {
        main.totals.standaloneServices = solo.totals.services;
        main.totals.packageSaving = money(solo.totals.services - main.totals.services);
      }
    }
    return main;
  }

  /* التشغيل الداخلي: نفس المنطق بفرق هل الباقة مطبقة ولا لأ */
  function run(n, usePackage) {
    const lines = [];      // البنود المسعّرة
    const covered = [];    // اللي جوه الباقة (للعرض بس، مش بنود مدفوعة)
    const unpriced = [];   // بنود غير مسعّرة
    const warnings = [];
    const notes = [];

    const allow = {};
    if (usePackage) { Object.keys(PACKAGE.includes).forEach(function (k) { allow[k] = PACKAGE.includes[k]; }); }

    /* --- 5.1 قراءة المدخلات --- */
    const items = n.items
      .map(function (it) {
        return {
          code: String(it && it.code || '').trim().toUpperCase(),
          qty: num(it && it.qty),
          slides: (it && it.slides != null) ? num(it.slides) : null
        };
      })
      .filter(function (it) { return it.code && it.qty > 0; });

    let adNet = num(n.adBudgetNet);
    let campaigns = 0;
    let reelCount = 0;

    items.forEach(function (it) {
      if (it.code === 'AD-001') { adNet = it.qty; return; }
      if (it.code === 'MB-001') { campaigns += it.qty; return; }
      if (it.code === 'CP-003' && n.reelsShotByMajaal === true) { reelCount += it.qty; return; }
    });
    if (!campaigns && num(n.campaigns) > 0) campaigns = num(n.campaigns);

    /* --- 5.2 بنود الكتالوج (مع تغطية الباقة) --- */
    items.forEach(function (it) {
      if (it.code === 'AD-001' || it.code === 'MB-001') return;
      if (it.code === 'CP-003' && n.reelsShotByMajaal === true) return;

      const cat = CATALOG_BY_CODE[it.code];
      if (!cat) {
        warnings.push('كود غير موجود في الكتالوج: ' + it.code + ' — اتحسب "غير مسعّر".');
        unpriced.push({ code: it.code, label: 'بند بكود غير معروف (' + it.code + ')', qty: it.qty,
          reason: 'الكود مش موجود في كتالوج الأسعار.' });
        return;
      }
      if (cat.price == null) {
        unpriced.push({ code: cat.code, label: cat.name, qty: it.qty,
          reason: 'البند مالوش سعر وحدة في الكتالوج.' });
        return;
      }

      const free = Math.min(it.qty, allow[cat.code] || 0);
      if (free > 0) {
        allow[cat.code] = (allow[cat.code] || 0) - free;
        covered.push({ code: cat.code, label: cat.name, qty: free, unitPrice: cat.price, value: money(free * cat.price) });
      }
      const extra = it.qty - free;
      if (extra > 0) {
        lines.push({
          section: 'catalog', code: cat.code, label: cat.name,
          qty: extra, unit: cat.unit, unitPrice: cat.price,
          amount: money(extra * cat.price),
          note: free > 0 ? ('الباقة بتغطي ' + free + ' — الزيادة ' + extra + ' بسعر الكتالوج') : ''
        });
      }

      // شرائح Carousel الزيادة: مفيش سعر في الشيت
      if (cat.code === 'CP-002' && it.slides && it.slides > RULES.carousel.includedSlides) {
        const extraSlides = (it.slides - RULES.carousel.includedSlides) * it.qty;
        unpriced.push({
          code: 'CP-002+', label: 'شرائح Carousel إضافية فوق ' + RULES.carousel.includedSlides,
          qty: extraSlides,
          reason: 'الكتالوج بيسعّر المنشور حتى 5 شرائح بس، وسعر الشريحة الزيادة غير محدد في الشيت.'
        });
      }
    });

    /* --- 5.3 Media Buying: 3,500 للحملة لحد 20,000، وفوق كده 20% من الإجمالي --- */
    let mediaCharge = 0;
    let mediaRule = null;
    if (campaigns > 0) {
      const mb = RULES.mediaBuying;
      const flatFee = money(mb.flatFeePerCampaign * campaigns);
      const shareFee = money(mb.revenueShareRate * adNet);
      let ruleFee, basis;
      if (adNet <= mb.flatBudgetCeiling) { ruleFee = flatFee; basis = 'flat'; }
      else { ruleFee = shareFee; basis = 'share'; }

      const includedValue = usePackage
        ? money(mb.flatFeePerCampaign * Math.min(campaigns, PACKAGE.includes['MB-001']))
        : 0;
      if (includedValue > 0) {
        covered.push({
          code: 'MB-001', label: 'إدارة حملتين إعلانيتين (داخل الباقة)',
          qty: Math.min(campaigns, PACKAGE.includes['MB-001']), unitPrice: mb.flatFeePerCampaign, value: includedValue
        });
      }

      mediaCharge = money(Math.max(0, ruleFee - includedValue));
      mediaRule = { basis: basis, ruleFee: ruleFee, includedValue: includedValue, campaigns: campaigns, adNet: adNet };

      if (ruleFee < includedValue) {
        warnings.push('قاعدة الـ20% طلعت ' + fmtEGP(ruleFee) + ' وهي أقل من قيمة أتعاب الإدارة المشمولة في الباقة (' +
          fmtEGP(includedValue) + '). مفيش فرق سالب — الأتعاب الإضافية = 0.');
      }
      if (basis === 'share' && usePackage && campaigns > PACKAGE.includes['MB-001']) {
        warnings.push('قاعدة الـ20% بتتحسب على إجمالي الميزانية ومش بتتغير بعدد الحملات، فالحملات الزيادة فوق 2 مش بتضيف أتعاب تحت القاعدة دي.');
      }
      if (mediaCharge > 0) {
        lines.push({
          section: 'media', code: 'MB-001',
          label: basis === 'flat'
            ? ('أتعاب إدارة ' + campaigns + ' حملة إعلانية (3,500 للحملة حتى 10 أيام)')
            : ('أتعاب إدارة الحملات — 20% من إجمالي الميزانية (' + campaigns + ' حملة)'),
          qty: 1, unit: '—', unitPrice: mediaCharge, amount: mediaCharge,
          note: basis === 'flat'
            ? 'الميزانية الإجمالية ' + fmtEGP(adNet) + ' ≤ 20,000، فالقاعدة المسطحة هي المطبقة.'
            : 'الميزانية الإجمالية ' + fmtEGP(adNet) + ' > 20,000، فأتعاب الإدارة 20% من الإجمالي.'
        });
      }
    } else if (adNet > 0) {
      warnings.push('فيه ميزانية إعلان ' + fmtEGP(adNet) + ' من غير أي حملة إعلانية مطلوبة — مفيش أتعاب إدارة محتسبة.');
    }

    /* --- 5.4 التصوير بدل خامات العميل --- */
    let shootTotal = 0;
    let deductTotal = 0;
    if (n.reelsShotByMajaal === true) {
      if (reelCount <= 0) {
        warnings.push('محدد إن مجال هي اللي تصوّر، بس عدد الريلز مش محدد — مفيش أيام تصوير محتسبة.');
      } else {
        const gearCode = n.reelsGear === 'camera' ? 'PH-002' : 'PH-001';
        const gearCat = CATALOG_BY_CODE[gearCode];
        const days = Math.ceil(reelCount / RULES.shooting.maxReelsPerDay);
        shootTotal = money(days * gearCat.price);
        lines.push({
          section: 'shooting', code: gearCode,
          label: 'يوم تصوير ' + (n.reelsGear === 'camera' ? 'بكاميرا احترافية' : 'بالموبايل') + ' شامل حتى 6 ريلز مكتملة',
          qty: days, unit: 'لليوم', unitPrice: gearCat.price, amount: shootTotal,
          note: reelCount + ' ريل ÷ 6 = ' + days + ' يوم (سعة ' + (days * RULES.shooting.maxReelsPerDay) + ' ريل)'
        });

        if (usePackage) {
          const dedQty = Math.min(reelCount, PACKAGE.includes['CP-003']);
          if (dedQty > 0) {
            deductTotal = money(dedQty * RULES.reelEditingUnit);
            lines.push({
              section: 'shooting', code: 'CP-003-DED',
              label: 'خصم قيمة مونتاج الريلز المشمولة أصلًا في الباقة',
              qty: dedQty, unit: 'للريل', unitPrice: -RULES.reelEditingUnit, amount: -deductTotal,
              note: 'بنخصم ' + fmtEGP(RULES.reelEditingUnit) + ' لكل ريل مستبدل عشان مفيش حساب مرتين للمونتاج'
            });
          }
          const leftInPackage = PACKAGE.includes['CP-003'] - dedQty;
          if (leftInPackage > 0) {
            notes.push('الباقة فيها ' + PACKAGE.includes['CP-003'] + ' ريل مونتاج، و' + dedQty +
              ' اتحولوا لتصوير. باقي ' + leftInPackage + ' ريل مونتاج لسه متاح لو العميل بعت خامات.');
          }
        }
      }
    }

    /* --- 5.5 بنود غير مسعّرة يطلبها العميل --- */
    (n.unpriced || []).forEach(function (u) {
      if (typeof u === 'string') {
        const known = UNPRICED_CATALOG.filter(function (x) { return x.code === u; })[0];
        if (known) unpriced.push({ code: known.code, label: known.label, qty: known.qty, reason: known.reason });
        else unpriced.push({ code: u, label: u, qty: 1, reason: 'بند غير مسعّر في الشيت — محتاج سعر من محمد.' });
      } else if (u && (u.label || u.code)) {
        unpriced.push({
          code: u.code || '-', label: u.label || 'بند غير مسعّر',
          qty: num(u.qty) || 1,
          reason: u.reason || 'بند غير مسعّر في الشيت — محتاج سعر من محمد.'
        });
      }
    });

    /* --- 5.6 الإجماليات --- */
    const sum = function (sec) {
      return money(lines.filter(function (l) { return l.section === sec; })
        .reduce(function (a, l) { return a + l.amount; }, 0));
    };
    const packagePrice = usePackage ? PACKAGE.price : 0;
    const extras = sum('catalog');
    const media = sum('media');
    const services = money(packagePrice + extras + media + sum('shooting'));

    const adMarkup = money(adNet * RULES.adMarkupRate);
    const adTotal = money(adNet + adMarkup);
    const grandTotal = money(services + adTotal);

    const totals = {
      packagePrice: packagePrice,
      extras: extras,
      mediaBuying: media,
      shooting: money(sum('shooting')),   // صافي التصوير بعد الخصم
      shootingGross: shootTotal,
      editingDeduction: deductTotal,
      services: services,
      adNet: money(adNet),
      adMarkup: adMarkup,
      adTotal: adTotal,
      grandTotal: grandTotal
    };

    return {
      ok: true,
      usePackage: usePackage,
      lines: lines,
      covered: covered,
      unpriced: unpriced,
      totals: totals,
      mediaRule: mediaRule,
      warnings: warnings,
      notes: notes
    };
  }

  return {
    CATALOG: CATALOG,
    CATALOG_BY_CODE: CATALOG_BY_CODE,
    PACKAGE: PACKAGE,
    RULES: RULES,
    UNPRICED_CATALOG: UNPRICED_CATALOG,
    priceQuote: priceQuote,
    fmt: fmt,
    fmtEGP: fmtEGP
  };
})();

if (typeof module !== 'undefined' && module.exports) { module.exports = MAJAAL_PRICING; }
if (typeof globalThis !== 'undefined') { globalThis.MAJAAL_PRICING = MAJAAL_PRICING; }
