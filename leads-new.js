/* ==========================================================================
   MJ_LEADS — صفحة الليدز الجديدة (٥ شاشات حسب الصلاحية)
   مستقل تمامًا: ملفه لوحده، بيفتح على نفس عميل Supabase (SB) وبيرسم في
   حاوية بيعملها بنفسه (#ldx). مش بيلمس #leads القديمة — بس بياخد مكانها
   في زر الناف بار. أي RPC بيستخدمه موجود ومختبر: leads_home / leads_list /
   lead_transfer / lead_wa_sent / lead_set_status.
   ========================================================================== */
(function () {
  'use strict';
  var URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';
  var ME = null, HOME = null, CUR = 'home', ARG = null, SEL = {}, NAMEOF = {}, BYPASS = false, ASSIGN_DENIED = false, ASSIGN_BUSY = false, ASSIGN_CHECKED = false, ASSIGN_SCOPE = null;

  /* ===== مهلة ومحاولة واحدة =====
     الرد على شبكة بطيئة ممكن ياخد ٤٥ ثانية، والانتظار ده ورا سبينر أسوأ من رسالة. أي نداء من الشاشة دي
     بياخد مهلة ٩ ثواني، وبعدها محاولة واحدة بس. مش حلقة إعادة محاولة — الشاشة بتقول «بيحاول» وتقف. */
  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, ms || 9000);
      p.then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
             function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }
  /* محاولة واحدة، ٦ ثواني. المحاولة التانية كانت بتضاعف الانتظار (٩+٩ = ٢٧ ثانية اللي شافها
     المدقق). الشاشة بترسم اللي على الجهاز فورًا، والنداء بياخد فرصته مرة واحدة. */
  function rpcOnce(name, args, ms) {
    return withTimeout(db().rpc(name, args || {}), ms || 6000).then(function (r) {
      if (r && r.error) throw r.error;
      return r;
    });
  }
  function db() {
    /* عميل المكتب الحقيقي هو window.SB — أي عميل تاني بيعمل قفل على نفس الجلسة والطلب بيعلّق */
    try { if (window.SB && window.SB.rpc) return window.SB; } catch (e) {}
    try { if (typeof SB !== 'undefined' && SB && SB.rpc) return SB; } catch (e) {}
    if (!window.__mjLeadsClient) window.__mjLeadsClient = supabase.createClient(URL, KEY);
    return window.__mjLeadsClient;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ar(n) { return String(n == null ? 0 : n); }
  function num(n) { try { return Number(n || 0).toLocaleString('ar-EG'); } catch(e) { return ar(n); } }
  var ROLE_AR = { saleslead: 'مدير مبيعات', sales: 'سيلز', owner: 'صاحب الشركة', manager: 'مدير' };
  function roleAr(k) { return ROLE_AR[k] || k || ''; }
  function el(id) { return document.getElementById(id); }

  /* ===== قياس سرعة فتح الشاشة =====
     «الليدز بتاخد ٢٨ ثانية» — من غير رقم مقاس مش بنعرف دي شبكة ولا رسم ولا باندل.
     بنسجل سطرين في debug_log لكل فتحة: أول رسم (shell) وأول بيانات (data). */
  var PT = null;
  function perfNow() { try { return Math.round(performance.now()); } catch (e) { return 0; } }
  function perfStart(scr) { PT = { s: scr, t: perfNow(), rpc: null, shell: 0 }; }
  function perfMark(kind, extra) {
    if (!PT) return;
    var p = { s: PT.s, kind: kind, ms: perfNow() - PT.t };
    if (extra) for (var k in extra) p[k] = extra[k];
    try { db().from('debug_log').insert({ phase: 'screen-perf', extra: p }).then(function () {}, function () {}); } catch (e) {}
  }

  var CSS = ''
  + '#ldx{position:fixed;left:0;right:0;top:0;bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:3900;background:#f4f0e4;color:#16202e;direction:rtl;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 0 12px;display:none;font-family:inherit}'
  + '#ldx.on{display:block}'
  /* ===== شريط واحد بس · ONE BAR =====
     الشاشة كانت بتطلّع `#bottomnav` القديم فوق نفسها بـz-index 4100، والشل بيرسم `.v5-nav` تحتها،
     فالشريط بيتبدّل شكله ومسافاته لما تدخل الليدز وترجع (شكوى محمد ١٢:١٠). الشريط بقى واحد: بتاع
     الشل، مرفوع فوق الشاشة، والقديم مقفول. */
  + 'body.ldx-on #bottomnav{display:none !important}'
  /* ===== الشريط اللي فوق الشاشة هو الشريط الوحيد =====
     `#ldx` مكانش بيسيب للشل شريطه: كان `inset:0` فبيغطيه، والشاشة كانت بتطلّع `#bottomnav` بتاعها
     فوقه بـz-index — شريطين بترتيب ومسافات مختلفة. دلوقتي الشاشة بتقف فوق الشريط مش عليه
     (`bottom: 74px`)، فالشريط واحد ومكانه ما بيتغيّرش. */
  /* ===== الترتيب في الناف بار: القاعدة بتتطبق وقت ما صفحة الليدز مفتوحة بس =====
     كانت `#bottomnav{direction:rtl}` على كل الشاشات، فأي شاشة تانية بتتقلب معاها. القاعدة الأضيق
     هي اللي تكسب: الشاشة اللي إحنا فاتحينها بس. */
  + 'body.ldx-on #bottomnav{direction:rtl}'
  + 'body.ldx-on #bottomnav .nav, body.ldx-on #bottomnav button{direction:rtl}'
  /* ===== مجموعات بتتقفل وتتفتح لوحدها =====
     «كل الصفوف مقفولة تحت هيدر واحد». كل مجموعة بقى ليها هيدرها وعدّادها، وبتتقفل لوحدها. */
  + '.lx-grp{margin-bottom:9px}'
  + '.lx-grp-h{display:flex;align-items:center;gap:9px;background:#16202e;color:#fff;border-radius:12px;padding:10px 12px;cursor:pointer;user-select:none}'
  + '.lx-grp-h b{flex:1;font-size:12.5px;font-weight:800;line-height:24px;color:#fff}'
  + '.lx-grp-h span{height:24px;min-width:28px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;line-height:1;color:#E6B64C;background:rgba(230,182,76,.14);border-radius:9px;padding:0 8px}'
  + '.lx-grp-h i{width:24px;height:24px;flex:0 0 24px;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:11px;line-height:1;color:#9fb2c8;transition:transform .15s}'
  + '.lx-grp.closed .lx-grp-h i{transform:rotate(-90deg)}'
  + '.lx-grp.closed .lx-grp-b{display:none}'
  + '.lx-grp-b{padding-top:7px}'
  /* شريط الفلتر: مقفول في الأول، وبيفتح ويحرّك اللستة تحته */
  + '.lx-ftoggle{display:flex;align-items:center;gap:8px;height:52px;box-sizing:border-box;background:#152537;border:1px solid #33506E;border-inline-start:3px solid #D9A94E;border-radius:12px;padding:0 12px;margin-bottom:8px;cursor:pointer}'
  + '.lx-ftoggle b{flex:1;font-size:12px;font-weight:800;color:#EAF1F8}'
  + '.lx-ftoggle span{font-size:11px;font-weight:800;color:#152537;background:#f0c96a;border-radius:9px;padding:2px 8px}'
  + '.lx-ftoggle i{width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;line-height:1;color:#E6B64C!important}'
  + '.lx-filters.hide{display:none}'
  + '#ldx *{box-sizing:border-box}'
  + '.lx-top{position:sticky;top:0;left:0;right:0;z-index:3;background:#16202e;color:#fff;padding:12px 14px 13px;display:flex;align-items:center;gap:10px}'
  + '.lx-top .lx-ttl{flex:1;text-align:center}'
  + '.lx-top h1{margin:0;font-size:17px;font-weight:800;letter-spacing:.2px}'
  + '.lx-top p{margin:2px 0 0;font-size:11.5px;opacity:.72}'
  + '.lx-mark{width:34px;height:34px;border-radius:50%;background:#e0a93b;color:#16202e;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px;flex:0 0 auto}'
  + '.lx-back{background:rgba(255,255,255,.12);border:0;color:#fff;border-radius:9px;padding:7px 11px;font:inherit;font-size:12px;font-weight:700;display:flex;align-items:center;gap:5px}'
  + '.lx-wrap{padding:10px 12px 0;max-width:1180px;margin:0 auto}'
  + '.lx-search{display:flex;align-items:center;gap:8px;height:52px;box-sizing:border-box;background:#fff;border:1px solid #e3dcc9;border-radius:12px;padding:10px 12px;margin-bottom:10px}'
  + '.lx-search input{flex:1;border:0;outline:0;font:inherit;font-size:13px;background:transparent;color:#16202e}'
  + '.lx-chips{display:flex;gap:7px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}'
  + '.lx-chips::-webkit-scrollbar{display:none}'
  + '.lx-chip{flex:0 0 auto;border:1px solid #e3dcc9;background:#fff;color:#3b4757;border-radius:999px;padding:7px 14px;font:inherit;font-size:12.5px;font-weight:700}'
  + '.lx-chip.on{background:#16202e;color:#fff;border-color:#16202e}'
  + '.lx-card{background:#fff;border:1px solid #eae3d1;border-radius:14px;padding:13px 14px;margin-bottom:10px;display:flex;align-items:center;gap:12px}'
  + '.lx-card.tap{cursor:pointer}'
  + '.lx-card .lx-ic{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px;flex:0 0 auto;background:#16202e;color:#fff}'
  + '.lx-card .lx-ic.gold{background:#e0a93b;color:#16202e}'
  + '.lx-card .lx-b{flex:1;min-width:0}'
  + '.lx-card .lx-b b{display:block;font-size:14.5px;font-weight:800}'
  + '.lx-card .lx-b span{display:block;font-size:11.5px;color:#7a8697;margin-top:2px}'
  + '.lx-num{font-size:26px;font-weight:900;line-height:1}'
  + '.lx-half{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}'
  + '.lx-half .lx-card{margin:0;flex-direction:column;align-items:stretch;gap:6px;position:relative}'
  + '.lx-half .lx-card b{font-size:12.5px;font-weight:700;color:#3b4757}'
  + '.lx-half .lx-card .lx-num{font-size:30px;text-align:left;direction:ltr}'
  + '.lx-tag{display:inline-block;align-self:flex-start;border-radius:8px;padding:3px 8px;font-size:10.5px;font-weight:800}'
  + '.lx-tag.g{background:#e2f3e8;color:#1f7a4d}.lx-tag.a{background:#fdf0d6;color:#a9761a}'
  + '.lx-tag.r{background:#fde6e2;color:#c0392b}.lx-tag.n{background:#eceff4;color:#5b6879}'
  + '.lx-strip{background:#16202e;color:#fff;border-radius:14px;padding:14px 8px;display:grid;grid-template-columns:repeat(4,1fr);margin-bottom:14px;text-align:center}'
  + '.lx-strip div b{display:block;font-size:21px;font-weight:900;direction:ltr}'
  + '.lx-strip div span{display:block;font-size:10.5px;opacity:.72;margin-top:3px}'
  + '.lx-strip div b.gold{color:#e0a93b}.lx-strip div b.green{color:#4fd18b}'
  + '.lx-sec{display:flex;align-items:baseline;justify-content:space-between;margin:16px 2px 9px}'
  + '.lx-sec b{font-size:13.5px;font-weight:800}'
  + '.lx-sec span{font-size:11px;color:#7a8697}'
  + '.lx-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}'
  + '.lx-p{background:#fff;border:1px solid #eae3d1;border-radius:14px;padding:12px 13px;cursor:pointer}'
  + '.lx-p .h{display:flex;align-items:center;gap:9px}'
  + '.lx-p .h .av{width:38px;height:38px;border-radius:50%;background:#16202e;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900}'
  + '.lx-p .h .av.gold{background:#e0a93b;color:#16202e}'
  + '.lx-p .h b{font-size:13px;font-weight:800;display:block}'
  + '.lx-p .h i{font-size:10.5px;color:#7a8697;font-style:normal;display:block}'
  + '.lx-p .n{font-size:24px;font-weight:900;margin:8px 0 7px;display:flex;align-items:baseline;gap:5px}'
  + '.lx-p .n small{font-size:11.5px;font-weight:700;color:#7a8697}'
  + '.lx-p .tags{display:flex;flex-wrap:wrap;gap:5px}'
  + '.lx-row{background:#fff;border:1px solid #eae3d1;border-radius:13px;padding:11px 13px;margin-bottom:9px}'
  + '.lx-row .t{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}'
  + '.lx-row .t b{font-size:13.5px;font-weight:800}'
  + '.lx-row .m{font-size:11px;color:#7a8697;margin-top:2px}'
  + '.lx-row .ph{font-size:12px;color:#3b4757;direction:ltr;text-align:right;margin-top:5px;font-weight:700}'
  + '.lx-row .acts{display:flex;gap:8px;margin-top:9px}'
  + '.lx-btn{flex:1;border:0;border-radius:10px;padding:10px;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}'
  + '.lx-btn.gold{background:#e0a93b;color:#16202e}'
  + '.lx-btn.line{background:#fff;border:1px solid #d8cfb8;color:#16202e}'
  + '.lx-btn.dark{background:#16202e;color:#fff}'
  + '.lx-btn:disabled{opacity:.55}'
  /* ===== شريط التحديد فوق شريط التنقل، مش فوقه بالغلط =====
     A bar pinned at bottom:0 sits UNDER the shell's own nav (a child cannot out-z-index the shell),
     so the assign button would be hidden behind the tabs. It sits above the nav height instead. */
  + '.lx-bar{position:fixed;left:0;right:0;bottom:calc(72px + env(safe-area-inset-bottom,0px));z-index:3201;background:#16202e;color:#fff;padding:11px 14px;display:flex;align-items:center;gap:10px;border-radius:14px 14px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.28)}'
  + '.lx-bar button[data-pickall]{background:#2a3a50;color:#fff}'
  + '.lx-crow{position:relative;margin-bottom:12px}'
  + '.lx-pick{position:static;grid-column:1;grid-row:1;width:30px;height:30px;margin:0;padding:0;border-radius:50%;border:2px solid #cfc6ad;background:#fff;color:transparent;font-size:15px;font-weight:900;line-height:1;z-index:3;display:flex;align-items:center;justify-content:center}'
  + '.lx-pick.on{background:#e0a93b;border-color:#e0a93b;color:#16202e}'
  + '.lx-crow.sel .lc{box-shadow:0 0 0 2px #e0a93b inset}'
  + '.lx-bar{position:fixed;left:0;right:0;bottom:calc(72px + env(safe-area-inset-bottom,0px));z-index:3201;background:#16202e;color:#fff;padding:11px 14px;display:flex;align-items:center;gap:12px}'
  + '.lx-bar b{flex:1;font-size:12.5px}'
  + '.lx-bar button{background:#e0a93b;color:#16202e;border:0;border-radius:10px;padding:11px 20px;font:inherit;font-weight:900;font-size:13px}'
  + '.lx-cols{display:grid;grid-template-columns:1fr;gap:12px}'
  + '.lx-col{background:#fbf8ef;border:1px solid #eae3d1;border-radius:14px;padding:10px}'
  + '.lx-col h4{margin:0 0 8px;font-size:12.5px;font-weight:800;display:flex;justify-content:space-between;align-items:center}'
  + '.lx-col h4 em{font-style:normal;background:#fff;border:1px solid #eae3d1;border-radius:999px;padding:1px 8px;font-size:11px}'
  + '.lx-col .c{background:#fff;border:1px solid #eae3d1;border-radius:11px;padding:9px 10px;margin-bottom:8px;cursor:pointer}'
  + '.lx-col .c.sel{border-color:#e0a93b;box-shadow:0 0 0 2px #f6e2b8}'
  + '.lx-col .c b{font-size:12.5px;font-weight:800;display:block}'
  + '.lx-col .c span{font-size:10.5px;color:#7a8697;display:block;margin-top:2px}'
  + '.lx-empty{text-align:center;color:#8a94a3;font-size:12.5px;padding:26px 10px}'
  + '.tr{display:flex;flex-direction:column;gap:10px}'
  + '.tr-kids{display:flex;flex-direction:column;gap:10px;margin-inline-start:14px;padding-inline-start:14px;border-inline-start:2px solid rgba(224,169,59,.45)}'
  + '.tr-branch{display:flex;flex-direction:column;gap:10px}'
  + '.tr-node{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #eae3d1;border-radius:14px;padding:10px 12px}'
  + '.tr-av{width:44px;height:44px;border-radius:50%;overflow:hidden;background:#16202e;color:#fff;display:grid;place-items:center;font-weight:900;flex:0 0 auto}'
  + '.tr-av img{width:100%;height:100%;object-fit:cover;display:block}'
  + '.tr-b{flex:1;min-width:0}'
  + '.tr-b b{display:block;font-size:13.5px;font-weight:800;color:#16202e}'
  + '.tr-b i{font-style:normal;font-size:11px;color:#5b6675}'
  + '.tr-nums{display:flex;gap:8px;margin-top:3px;font-size:10.5px;color:#3f4a58;flex-wrap:wrap}'
  + '.tr-nums .late{color:#d2354a;font-weight:800}'
  + '.tr-node.root{border-color:#e0a93b;background:#fffaf0}'
  + '.tr-node.lead{border-color:#cfe0f5}'
  + '.lx-act{background:#fff;color:#152537;border:1px solid #eae3d1;border-radius:12px;padding:10px 12px;margin-bottom:7px;display:flex;gap:10px;align-items:center}'
  + '.lx-act i{font-style:normal;font-size:11px;color:#7a8697;direction:ltr;min-width:40px}'
  + '.lx-act b{font-size:12px;font-weight:700;flex:1;color:#152537}'
  + '@media(min-width:820px){'
  + ' .lx-grid{grid-template-columns:repeat(4,1fr)}'
  + ' .lx-cols{grid-template-columns:repeat(4,1fr)}'
  + ' .lx-wrap{padding:80px 22px 0}'
  + '}';

  var CSS2 = ''
  + '.lx-prow{background:#fff;border:1px solid #eae3d1;border-radius:16px;padding:14px 15px;margin-bottom:10px;display:flex;align-items:center;gap:13px;cursor:pointer}'
  + '.lx-prow .av{width:46px;height:46px;border-radius:50%;background:#16202e;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:16px;flex:0 0 auto}'
  + '.lx-prow .av.gold{background:#e0a93b;color:#16202e}'
  + '.lx-prow .b{flex:1;min-width:0}'
  + '.lx-prow .b b{display:block;font-size:15.5px;font-weight:800}'
  + '.lx-prow .b i{display:block;font-style:normal;font-size:12px;color:#7a8697;margin-top:2px}'
  + '.lx-prow .b .tags{display:flex;gap:5px;margin-top:7px;flex-wrap:wrap}'
  + '.lx-prow .n{font-size:22px;font-weight:900;text-align:left;direction:rtl}'
  + '.lx-prow .n small{display:block;font-size:10.5px;font-weight:700;color:#7a8697}'
  + '.lx-prow .chev{color:#c3cbd6;font-size:20px}'
  ;

  /* ===== 1.6.57: الشكل الجديد (كحلي/ذهبي) + كارت الليد ب٤ تابات ===== */
  var CSS3 = ''
  + '#ldx{background:#152537;color:#EAF1F8}'
  + '.lx-top{background:#0E1B2A}'
  + '.lx-wrap{max-width:760px}'
  + '.lx-search{background:#1D3147;border:1px solid #27405B}'
  + '.lx-filters{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;position:relative;z-index:20;pointer-events:auto}'
  + '.lx-filters select,.lx-filters input{appearance:auto;-webkit-appearance:menulist;-webkit-tap-highlight-color:transparent;touch-action:manipulation}'
  + '.lx-f{background:#1D3147;color:#E8EEF6;border:1px solid #27405B;border-radius:10px;padding:9px 10px;font:inherit;font-size:13px;width:100%}'
  + '#lx-f-clear{grid-column:1/-1;width:100%;padding:9px;font-size:13px}'
  + '.lx-search input{color:#EAF1F8}'
  + '.lx-search input::placeholder{color:#7C90A8}'
  + '.lx-chip{background:#1D3147;border-color:#27405B;color:#C7D5E4}'
  + '.lx-chip.on{background:#D9A94E;border-color:#D9A94E;color:#152537}'
  + '.lx-card,.lx-prow,.lx-row,.lx-col,.lx-act{background:#1D3147;border-color:#27405B;color:#EAF1F8}'
  + '.lx-card .lx-b span,.lx-prow .b i,.lx-row .m{color:#9FB2C7}'
  + '.lx-num,.lx-strip div b{color:#EAF1F8}'
  + '.lx-strip{background:#0E1B2A}'
  + '.lx-prow .n small,.lx-row .ph{color:#C7D5E4}'
  + '.lx-btn.gold{background:#D9A94E;color:#152537}'
  + '.lx-btn.line{background:#152537;border-color:#33506E;color:#EAF1F8}'
  + '.lx-btn.dark{background:#D9A94E;color:#152537}'
  + '.lx-tag.g{background:#1E4A3A;color:#7FE0B0}.lx-tag.a{background:#4A3A17;color:#F0C878}'
  + '.lx-tag.r{background:#4A2320;color:#F3A79C}.lx-tag.n{background:#243B54;color:#B9C9DA}'
  + '.lc{background:#1D3147;border:1px solid #27405B;border-radius:16px;margin-bottom:12px;overflow:hidden}'
  + '.lx-crow .lc{margin-bottom:0}'
  + '.lc-h{padding:14px 15px 10px}'
  + '.lc-h.has-pick{display:grid;grid-template-columns:30px minmax(0,1fr);column-gap:10px;align-items:center;direction:ltr}'
  + '.lc-h.has-pick .lc-top{grid-column:2}'
  + '.lc-h.has-pick .lc-m,.lc-h.has-pick .lc-ph{grid-column:1/-1;direction:rtl;text-align:right}'
  + '.lx-crow [hidden]{display:none!important}'
  + '.lc-h b{font-size:16px;font-weight:800;display:block;color:#fff}'
  + '.lc-m{font-size:11.5px;color:#9FB2C7;margin-top:3px}'
  + '.lc-stats{display:flex;gap:14px;margin-top:9px;font-size:11.5px;color:#C7D5E4}'
  + '.lc-stats i{font-style:normal;color:#D9A94E;font-weight:800}'
  + '.lc-ph{font-size:14px;font-weight:800;direction:ltr;text-align:right;color:#fff;margin-top:8px}'
  + '.lc-bar{background:#D9A94E;color:#152537;font-size:11.5px;font-weight:800;padding:7px 15px}'
  + '.lc-tabs{display:flex;border-top:1px solid #27405B}'
  + '.lc-tabs button{flex:1;background:transparent;border:0;color:#9FB2C7;font:inherit;font-size:11.5px;font-weight:700;padding:10px 4px}'
  + '.lc-tabs button.on{color:#D9A94E;box-shadow:inset 0 -2px 0 #D9A94E}'
  + '.lc-pane{padding:12px 15px;font-size:12.5px;color:#C7D5E4;line-height:1.8}'
  /* ===== لمحة الكارت: اللي كان ناقص =====
     اللقطة قالت «٤ سطور بس». الداتا كانت موجودة في الجدول: فيسبوك ٧٤٪ من الليدز، والعنوان والمتابعين.
     اللمحة بتعرضهم فوق، واللينكات أزرار بتفتح، مش نص يتنسخ. */
  + '.lc-glance{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-top:10px}'
  + '.lc-glance div{font-size:11.5px;color:#C7D5E4}'
  + '.lc-glance b{display:block;font-size:10px;color:#7d92ad;font-weight:700;margin-bottom:1px}'
  + '.lc-links{display:flex;gap:8px;padding:0 15px 10px;flex-wrap:wrap}'
  + '.lc-lk{display:inline-flex;align-items:center;gap:6px;text-decoration:none;font-size:11.5px;font-weight:800;'
  + 'border-radius:10px;padding:8px 12px;border:1px solid #33506E;background:#152537;color:#EAF1F8}'
  + '.lc-lk.fb{border-color:#2f5fa8}'
  + '.lc-lk.ig{border-color:#a8457a}'
  + '.lx-rate{font-size:10.5px;font-weight:800;border:1px solid;border-radius:9px;padding:2px 8px}'
  + '.lx-pstats{background:#16202e;border-radius:16px;padding:12px 13px;margin-bottom:12px}'
  + '.lx-pstats-h{display:flex;align-items:center;gap:8px;margin-bottom:10px}'
  + '.lx-pstats-h b{flex:1;color:#fff;font-size:13.5px;font-weight:800}'
  + '.lx-pstats .lx-strip{margin:0;background:transparent;padding:0}'
  + '.lx-pstats .lx-strip>div b{color:#fff;font-size:15px}'
  + '.lx-pstats .lx-strip>div span{color:#9fb2c8;font-size:10px}'
  + '.lx-crow{margin-bottom:12px}'
  + '.lx-rowacts{display:flex;gap:6px;margin-top:8px}'
  + '.lx-rowacts button{flex:1;font-size:11px;padding:7px 8px;border-radius:9px}'
  + '.lc-acts button i{font-style:normal;margin-left:5px;font-size:13px}'
  + '.lc-pane div b.k{color:#7d92ad;font-weight:700}'
  + '.lc-acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 15px 14px}'
  + '.lc-acts.three{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding-top:12px;align-items:stretch}'
  + '.lc-acts.three button{height:46px;min-width:0;display:flex;align-items:center;justify-content:center;padding:0 8px}'
  + '.lc-done{display:block;width:calc(100% - 30px);margin:0 15px 14px;background:transparent;border:1px dashed #33506E;color:#D9A94E;border-radius:10px;padding:9px;font:inherit;font-size:11.5px;font-weight:800}'
  + '.lc-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}'
  + '.lc-h.has-pick .lc-top{display:flex;align-items:center;justify-content:flex-start;gap:8px;direction:ltr}'
  + '.lc-h.has-pick .lc-top b{flex:1 1 auto;min-width:0;text-align:right;overflow-wrap:anywhere}'
  + '.lc-h.has-pick .lc-top .lx-tag{flex:0 0 auto;white-space:nowrap}'
  + '.lc-h{cursor:pointer}'
  + '.lc-acts button{border:1px solid #33506E;background:#152537;color:#EAF1F8;border-radius:10px;padding:10px;font:inherit;font-size:12px;font-weight:700}'
  + '.lc-acts button.primary{background:#D9A94E;border-color:#D9A94E;color:#152537;font-weight:900}'
  + '.lc-log{max-height:190px;overflow:auto}'
  + '.lc-log div{padding:6px 0;border-bottom:1px solid #24374E;font-size:11.5px}'
  + '.lc-log span{color:#8FA3BA;font-size:10.5px}'
  + '.lc-face{margin:10px 15px 0;padding:10px 11px;border:1px solid #2b425d;border-radius:12px;background:#101e2d;color:#eaf1f8}'
  + '.lc-face-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:3px 0;font-size:11.5px}'
  + '.lc-face-row span{flex:0 0 auto;color:#91a5bb}'
  + '.lc-face-row b{min-width:0;text-align:left;font-weight:800;color:#f3f5f7}'
  + '.lc-face-note{margin-top:5px;color:#cbd5e1;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + '.lc-history-link{display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:7px;padding:7px 0 0;border:0;border-top:1px solid #293e55;background:transparent;color:#e6b64c;font:inherit;font-size:11.5px;font-weight:800;text-align:right;cursor:pointer}';

  var TABS = [['ov','نظرة'],['log','السجل'],['lnk','اللينكات'],['fu','المتابعة']];
  var OPEN_TAB = {};

  function daysLate(v) {
    var t = Date.parse(v || ''); if (isNaN(t)) return 0;
    return Math.max(0, Math.floor((Date.now() - t) / 86400000));
  }
  /* لمحة: النوع · المنطقة · الحالة · الأولوية · آخر تواصل · المتابعة الجاية */
  function glanceHTML(r) {
    var cells = [];
    if (r.business_type) cells.push(['النوع', r.business_type]);
    if (r.city || r.address) cells.push(['المنطقة', r.address && r.address !== r.city ? (r.city ? r.city + ' · ' + r.address : r.address) : (r.city || r.address)]);
    cells.push(['الحالة', r.outcome || (r.contacted_at ? 'اتبعت' : 'جديد')]);
    if (r.priority) cells.push(['الأولوية', ({A:'أ',B:'ب',C:'ج'})[String(r.priority).toUpperCase()] || r.priority]);
    if (r.contacted_at) cells.push(['آخر تواصل', String(r.contacted_at).slice(0, 10)]);
    if (r.next_follow_up) cells.push(['المتابعة الجاية', String(r.next_follow_up).slice(0, 10)]);
    return '<div class="lc-glance">' + cells.map(function (c) {
      return '<div><b>' + esc(c[0]) + '</b>' + esc(c[1]) + '</div>';
    }).join('') + '</div>';
  }
  /* اللينكات أزرار بتفتح — مش نص */
  function linksHTML(r) {
    var out = '';
    if (r.facebook_url) out += '<a class="lc-lk fb" href="' + esc(r.facebook_url) + '" target="_blank" rel="noopener">فيسبوك</a>';
    if (r.instagram_url) out += '<a class="lc-lk ig" href="' + esc(r.instagram_url) + '" target="_blank" rel="noopener">انستجرام</a>';
    if (r.phone) out += '<a class="lc-lk" href="https://wa.me/' + esc(String(r.phone).replace(/[^0-9]/g, '')) + '" target="_blank" rel="noopener">واتساب</a>';
    return out ? '<div class="lc-links">' + out + '</div>' : '';
  }
  /* التابات اللي مالهاش داتا متتعرضش أصلًا */
  function tabsFor(r) {
    var t = [['ov', 'نظرة']];
    var n = (window.__lxLogN || {})[r.id];
    if (n !== 0 || OPEN_TAB[r.id] === 'log') t.push(['log', 'السجل']);
    t.push(['lnk', 'اللينكات']);
    if (r.next_follow_up || r.wa_message) t.push(['fu', 'المتابعة']);
    return t;
  }
  function cardHTML(r, full, pickHtml) {
    /* A CARD IN A LIST IS A ROW, NEVER A PANEL. The list used to keep the last opened tab on the row, so after
       he opened a lead and came back, that lead rendered expanded inside the list — the old inline behaviour he
       said he does not want, sitting under the new page. Only the card page passes full=true. */
    var tab = full ? (OPEN_TAB[r.id] || 'ov') : '';
    var selection = pickHtml || '';
    var late = daysLate(r.next_follow_up);
    /* الشيب مرحلة، مش «خلص» على كل كارت: فاتت متابعته = متابعة · اتبعتله = اتبعت · اتكلم بس = اتواصل · ولا حاجة = جديد */
    var st = late > 0 ? ['متابعة', 'r']
      : r.outcome ? ['اتبعت', 'a']
      : r.contacted_at ? ['اتواصل', 'a']
      : ['جديد', 'n'];
    var h = '<div class="lc" data-card="' + esc(r.id) + '">'
      + '<div class="lc-h' + (selection ? ' has-pick' : '') + '" data-open="' + esc(r.id) + '">'
      + selection
      + (selection
        ? '<div class="lc-top"><span class="lx-tag ' + st[1] + '">' + st[0] + '</span><b>' + esc(r.name) + '</b></div>'
        : '<div class="lc-top"><b>' + esc(r.name) + '</b><span class="lx-tag ' + st[1] + '">' + st[0] + '</span></div>')
      + '<div class="lc-m">' + (r.next_follow_up
          ? 'المتابعة الجاية: ' + esc(String(r.next_follow_up).slice(0, 10)) + (late ? ' · متأخر ' + (late === 1 ? 'يوم' : late + ' يوم') : '')
          : 'مفيش متابعة محددة') + '</div>'
      + '<div class="lc-ph">' + esc(r.phone || '') + '</div>'
      + (full ? leadFaceHTML(r) : '')
      + (full ? glanceHTML(r) : '')
      + '</div>'
      + (full ? linksHTML(r) : '')
      + '<div class="lc-acts three">'
      + '<button class="primary" data-tel="' + esc(r.phone || '') + '">اتصال</button>'
      + '<button class="primary" data-wa="' + esc(r.id) + '" data-phone="' + esc(r.phone || '') + '">واتساب</button>'
      + '<button data-act="snooze" data-lead="' + esc(r.id) + '">تأجيل</button>'
      + '</div>'
      + (String(r.wa_state || '') === 'sent' ? '' : '<button class="lc-done" data-sent="' + esc(r.id) + '">تم الإرسال ✓</button>');
    if (tab) {
      var tabs = tabsFor(r);
      if (tabs.map(function (x) { return x[0]; }).indexOf(tab) < 0) tab = 'ov';
      h += '<div class="lc-tabs">' + tabs.map(function (t) {
          return '<button data-tab="' + t[0] + '" data-lead="' + esc(r.id) + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
        }).join('') + '</div>'
        + '<div class="lc-pane">' + paneHTML(r, tab) + '</div>'
        + '<div class="lc-acts">'
        + '<button data-act="msg" data-lead="' + esc(r.id) + '"><i>💬</i>رسالة جاهزة</button>'
        + '<button data-act="note" data-lead="' + esc(r.id) + '"><i>📝</i>ملاحظة</button>'
        + '<button data-act="meet" data-lead="' + esc(r.id) + '"><i>📅</i>ميتنج</button>'
        + '<button data-act="transfer" data-lead="' + esc(r.id) + '"><i>🔀</i>تحويل</button>'
        + '<button data-act="archive" data-lead="' + esc(r.id) + '"><i>🗄</i>أرشيف</button>'
        + '</div>';
    }
    return h + '</div>';
  }
  function leadDate(value) {
    if (!value) return '';
    var d = new Date(value);
    if (isNaN(d.getTime())) return '';
    try { return new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(d); }
    catch (e) { return d.toLocaleString('ar-EG'); }
  }
  function leadFaceHTML(r) {
    var hasAssignee = Object.prototype.hasOwnProperty.call(r, 'assignee_name') && r.assignee_name !== undefined;
    var hasAction = (Object.prototype.hasOwnProperty.call(r, 'last_at') && r.last_at !== undefined) || (Object.prototype.hasOwnProperty.call(r, 'last_title') && r.last_title !== undefined) || (Object.prototype.hasOwnProperty.call(r, 'last_kind') && r.last_kind !== undefined);
    var hasNote = Object.prototype.hasOwnProperty.call(r, 'note') && r.note !== undefined;
    if (!hasAssignee && !hasAction && !hasNote) return '';
    var assignee = hasAssignee ? (r.assignee_name === null ? 'الخزنة' : (String(r.assignee_name || '').trim() || '—')) : '';
    var action = r.last_title || r.last_kind || '';
    var when = leadDate(r.last_at);
    var last = r.last_at ? (action ? action + (when ? ' · ' + when : '') : (when || 'مفيش حركة')) : 'مفيش حركة';
    return '<div class="lc-face">'
      + (hasAssignee ? '<div class="lc-face-row"><span>المسؤول</span><b>' + esc(assignee || '—') + '</b></div>' : '')
      + (hasAction ? '<div class="lc-face-row"><span>آخر حركة</span><b>' + esc(last) + '</b></div>' : '')
      + (hasNote && String(r.note || '').trim() ? '<div class="lc-face-note" title="' + esc(String(r.note).trim()) + '">' + esc(String(r.note).trim()) + '</div>' : '')
      + '<button type="button" class="lc-history-link" data-history="' + esc(r.id) + '">السجل الكامل <span>›</span></button>'
      + '</div>';
  }
  function paneHTML(r, tab) {
    if (tab === 'log') return '<div class="lc-log" id="log-' + esc(r.id) + '">بيحمّل…</div>';
    if (tab === 'lnk') return '<div>الرقم: ' + esc(r.phone || '') + '<br>واتساب: wa.me/' + esc(String(r.phone || '').replace(/[^0-9]/g, ''))
      + (r.facebook_url ? '<br>فيسبوك: <a href="' + esc(r.facebook_url) + '" target="_blank" rel="noopener" style="color:#8fc0ff">' + esc(String(r.facebook_url).replace(/^https?:\/\/(www\.)?/, '')) + '</a>' : '<br>فيسبوك: مش متسجل')
      + (r.instagram_url ? '<br>انستجرام: <a href="' + esc(r.instagram_url) + '" target="_blank" rel="noopener" style="color:#e79ac6">' + esc(String(r.instagram_url).replace(/^https?:\/\/(www\.)?/, '')) + '</a>' : '<br>انستجرام: مش متسجل')
      + '</div>';
    if (tab === 'fu') return '<div>' + (r.next_follow_up ? 'المتابعة: ' + esc(String(r.next_follow_up).slice(0, 10)) + (daysLate(r.next_follow_up) ? ' · متأخر ' + daysLate(r.next_follow_up) + ' يوم' : '') : 'مفيش متابعة محددة')
      + (r.wa_message ? '<br><br><b style="color:#D9A94E">الرسالة الجاهزة:</b><br>' + esc(r.wa_message) : '') + '</div>';
    var rows = [];
    if (r.business_type) rows.push(['النوع', r.business_type]);
    if (r.address) rows.push(['العنوان', r.address]);
    if (r.city) rows.push(['المنطقة', r.city]);
    rows.push(['الحالة', r.outcome || (r.contacted_at ? 'اتبعت' : 'جديد')]);
    if (r.priority) rows.push(['الأولوية', ({A:'أ',B:'ب',C:'ج'})[String(r.priority).toUpperCase()] || r.priority]);
    if (r.contacted_at) rows.push(['آخر تواصل', String(r.contacted_at).slice(0, 10)]);
    if (r.next_follow_up) rows.push(['المتابعة الجاية', String(r.next_follow_up).slice(0, 10)]);
    if (r.followers) rows.push(['المتابعين', num(r.followers)]);
    if (r.google_rating) rows.push(['تقييم جوجل', String(r.google_rating)]);
    return '<div>' + rows.map(function (x) { return '<div><b class="k">' + esc(x[0]) + ':</b> ' + esc(x[1]) + '</div>'; }).join('') + '</div>';
  }
  function loadLog(id) {
    var box = el('log-' + id); if (!box) return;
    db().rpc('lead_history', { p_lead_id: id, p_limit: 30 }).then(function (r) {
      var msg = r && r.error ? String(r.error.message || r.error.code || r.error) : '';
      if (msg.indexOf('not_visible') >= 0) { box.innerHTML = 'مش مسموح تشوف سجل الرقم ده'; return; }
      if (msg.indexOf('not_signed_in') >= 0 || msg.indexOf('unknown_lead') >= 0) {
        var card = box.closest('.lc'); var line = card && card.querySelector('.lc-history-link'); if (line) line.style.display = 'none';
        box.innerHTML = ''; return;
      }
      if (r && r.error) { box.innerHTML = 'مش قادر أجيب السجل'; return; }
      var rows = (r && r.data && r.data.rows) || [];
      box.innerHTML = rows.length ? rows.map(function (e) {
        var when = leadDate(e.occurred_at);
        return '<div><span>' + esc(when) + '</span> · ' + esc((e.actor || '') + (e.actor && (e.title || e.kind) ? ' · ' : '') + (e.title || e.kind || 'حركة')) + (e.body ? ' — ' + esc(e.body) : '') + '</div>';
      }).join('') : 'مفيش حركة';
    }, function () { box.innerHTML = 'مش قادر أجيب السجل'; });
  }

  function mount() {
    if (el('ldx')) return;
    var st = document.createElement('style'); st.id = 'ldx-css'; st.textContent = CSS;
    document.head.appendChild(st);
    var st2 = document.createElement('style'); st2.id = 'ldx-css2'; st2.textContent = CSS2;
    document.head.appendChild(st2);
    var st3 = document.createElement('style'); st3.id = 'ldx-css3'; st3.textContent = CSS3;
    document.head.appendChild(st3);
    var d = document.createElement('div'); d.id = 'ldx';
    d.innerHTML = '<div id="ldx-body"></div>';
    document.body.appendChild(d);
  }
  function tabOn() {
    try {
      var btns = document.querySelectorAll('[data-nav]');
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i], isLeads = b.getAttribute('data-nav') === 'leads';
        b.className = isLeads ? 'nav on' : 'nav';
      }
    } catch (e) {}
  }
  /* ===== التبويب النشط على شريط الشل · MARK THE SHELL TAB =====
     الشريط بقى واحد (بتاع الشل)، فلازم هو اللي يعرف إن إحنا في الليدز وهو اللي يرجّع التحديد لما نقفل. */
  function shellTab(id) {
    try {
      var nav = document.querySelector('.v5-nav'); if (!nav) return;
      var bs = nav.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) {
        var g = bs[i].getAttribute('data-go');
        bs[i].classList.toggle('on', g === id);
      }
    } catch (e) {}
  }
  function open() {
    mount();
    /* THE BAR STAYS. v5.css hides #bottomnav whenever the v5 layer is on (v5-on / v5-panel / v5-hdr), which is
       how the leads screen ended up covering the way back. This class keeps the bar drawn above the screen. */
    try { document.body.classList.add('ldx-on'); } catch (e) {}
    /* الباب القديم يتقفل قبل ما الجديد يفتح — كان بيفتح فوقه وخلّى النجمة تودّي للقديمة */
    try { var old = document.getElementById('leads'); if (old) { old.classList.remove('open'); old.style.display = 'none'; } } catch (e) {}
    el('ldx').classList.add('on'); tabOn(); go('home');
    /* ===== مصدر واحد لحالة التبويب · ONE SOURCE FOR THE LIT TAB =====
       الشاشة كانت بتلوّن «الليدز» بقواعد CSS وبتسيب الشل يلوّن تبويب الراوت كمان، فاتنين بيضيّوا
       مع بعض (شكوى محمد ١:٢٨). دلوقتي الشل هو اللي بيقرر: هو بيلوّن «الليدز» لما `body.ldx-on`
       موجود، ومحدش تاني بيلمس التبويبات. الشاشة بتطلب منه يعيد الرسم وبس. */
    try { if (window.__V5 && window.__V5.refresh) window.__V5.refresh(); } catch (e) {}
  }
  function close() {
    var d = el('ldx'); if (d) d.classList.remove('on');
    try { document.body.classList.remove('ldx-on'); } catch (e) {}
    /* الشل بيرجّع التبويب للي إحنا فيه من الراوت نفسه */
    try { if (window.__V5 && window.__V5.refresh) window.__V5.refresh(); } catch (e) {}
    try { if (window.__app && window.__app.navRender) window.__app.navRender(); } catch (e) {}
  }

  function top(title, sub, back) {
    return '<div class="lx-top">'
      + (back ? '<button class="lx-back" data-back="1">رجوع ›</button>' : '<span class="lx-mark">م</span>')
      + '<div class="lx-ttl"><h1>' + esc(title) + '</h1>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>'
      + (back ? '<span class="lx-mark">م</span>' : '<span style="width:34px"></span>')
      + '</div>';
  }
  function body(html) {
    var b = el('ldx-body'); if (b) b.innerHTML = html;
    if (PT && !PT.shell) { PT.shell = 1; perfMark('shell'); }
    var d = el('ldx');
    if (d) { d.scrollTop = 0; requestAnimationFrame(function () { d.scrollTop = 0; }); }
  }
  /* كل نص الخطأ اللي بيوصل محمد عربي بس. النص الإنجليزي الخام بيتسجل في الكونسول ومش بيظهر. */
  function arErr(e, what){
    try { console.warn('[leads] ' + (what||'error'), e); } catch(_){}
    var m = String((e && e.message) || e || '');
    if (/statement timeout|canceling statement/i.test(m)) return what + ': خد وقت أطول من المسموح. حاول تاني.';
    if (/not_signed_in/i.test(m)) return 'لازم تدخل تاني.';
    if (/not_visible/i.test(m)) return 'الأرقام دي مش متاحة لحسابك.';
    if (/Failed to fetch|network|NetworkError/i.test(m)) return 'النت قطع. حاول تاني.';
    return what + '. حاول تاني.';
  }
  /* ===== الرسالة كانت بتقول «حاول تاني» ومفيش زرار يحاول =====
     دلوقتي فيه زرارين: حاول تاني (بيعيد نفس القراءة في مكانه) وارجع للمكتب. ولو فيه صفوف
     من قراءة سابقة، بنعرضها تحت الرسالة بدل شاشة فاضية. */
  function err(e) {
    var keep = (window.__lxRows && Object.keys(window.__lxRows).length) ? ''
      : '';
    return '<div class="lx-empty">' + esc(arErr(e, 'مش قادر أجيب الأرقام دلوقتي')) + keep
      + '<br><br><button class="lx-btn gold" data-retry="1" style="max-width:220px;margin:0 auto 8px">حاول تاني</button>'
      + '<button class="lx-btn line" data-close="1" style="max-width:220px;margin:0 auto">ارجع للمكتب</button></div>';
  }

  function homeHTML(h) {
    var t = h.totals || {}, c = h.cards || {};
    var scope = (h.me && h.me.scope) || 'own';
    var gTeam = scope === 'own' ? 'mine' : 'people';
    var gBoard = scope === 'own' ? 'mine' : 'board';
    return '<div class="lx-top"><button class="lx-back" data-close="1">رجوع ›</button>'
      + '<div class="lx-ttl"><h1>الليدز</h1><p>الأرقام والمتابعات</p></div><span style="width:66px"></span></div>'
      + '<div class="lx-wrap">'
      + '<div class="lx-search"><input id="lx-q" placeholder="ابحث باسم النشاط أو رقم الموبايل" autocomplete="off"></div>'
      + '<div class="lx-card tap" data-go="tree"><div class="lx-ic gold">' + ar(c.team) + '</div>'
      + '<div class="lx-b"><b>الفريق</b><span>مين معاه كام رقم</span></div><span style="color:#c3cbd6">›</span></div>'
      + '<div class="lx-card tap" data-go="nums"><div class="lx-ic">#</div>'
      + '<div class="lx-b"><b>الأرقام</b><span>منهم ' + num(t.unassigned) + ' غير موزع</span></div>'
      + '<div class="lx-num">' + num(t.total) + '</div></div>'
      + '<div class="lx-half">'
      + '<div class="lx-card tap" data-go="'+gBoard+'"><b>ليدز جديدة</b><div class="lx-num">' + num(c.new_leads) + '</div>'
      + '</div>'
      + '<div class="lx-card tap" data-go="'+gBoard+'"><b>متابعات النهاردة</b><div class="lx-num">' + num(c.due_today) + '</div>'
      + (c.due_today ? '' : '<span class="lx-tag g">مفيش متابعة النهاردة</span>') + '</div>'
      + '</div>'
      + '<div class="lx-card tap" data-go="drafts"><div class="lx-ic">!</div>'
      + '<div class="lx-b"><b>محتاج قرار منك</b><span>ليدز مستنية موافقة قبل التوزيع</span></div>'
      + '<div class="lx-num">' + num(c.needs_decision) + '</div></div>'
      + '<div class="lx-sec"><b>آخر حركة</b><span>كل الحركة</span></div>'
      + '<div id="lx-acts"><div class="lx-empty">بيحمّل…</div></div>'
      + '</div>';
  }

  function peopleHTML(h) {
    var t = h.totals || {}, ps = h.people || [];
    var html = '<div class="lx-wrap">'
      + '<div class="lx-strip">'
      + '<div><b>' + num(t.total) + '</b><span>إجمالي الأرقام</span></div>'
      + '<div><b class="gold">' + num(t.assigned) + '</b><span>موزع</span></div>'
      + '<div><b>' + num(t.unassigned) + '</b><span>غير موزع</span></div>'
      + '<div><b class="green">' + num(t.contacted) + '</b><span>اتبعت واتساب</span></div>'
      + '</div>'
      + '<div class="lx-sec"><b>الفريق</b><span>دوس على أي حد تشوف أرقامه</span></div>'
      + '<div class="lx-people">';
    loadPeopleStats();
    ps.forEach(function (p) {
      var st = statsFor(p.person_id) || p;
      var rt = ratingOf(st);
      html += '<div class="lx-prow" ' + (p.role_key === 'saleslead' ? 'data-team="' : 'data-person="') + esc(p.person_id) + '">'
        + '<div class="av' + (p.role_key === 'saleslead' ? ' gold' : '') + '">' + esc((p.name || '؟').slice(0, 1)) + '</div>'
        + '<div class="b"><b>' + esc(p.name) + '</b><i>' + esc(roleAr(p.role_key)) + '</i>'
        + '<div class="tags"><span class="lx-tag a">اتبعت ' + num(p.sent) + '</span>'
        + '<span class="lx-tag g">رد ' + num(p.replied) + '</span>'
        + '<span class="lx-tag r">متابعة ' + num(p.due) + '</span>'
        + '<span class="lx-rate" style="color:' + rt.color + ';border-color:' + rt.color + '55;background:' + rt.color + '18">' + esc(rt.label) + '</span></div></div>'
        + '<div class="n">' + num(p.assigned) + '<small>رقم</small></div>'
        + '<div class="chev">›</div></div>';
    });
    html += '</div>';
    if (t.unassigned > 0 && (h.me.scope === 'all' || h.me.scope === 'team')) {
      html += '<div class="lx-card" style="margin-top:12px"><div class="lx-b"><b>' + ar(t.unassigned) + ' رقم لسه غير موزع</b>'
        + '<span>مستني حد ياخدهم من الخزنة</span></div>'
        + '<button class="lx-btn gold" style="flex:0 0 auto;padding:10px 18px" data-go="board">وزّع</button></div>';
    }
    html += '<div class="lx-card" style="margin-top:12px;flex-direction:column;align-items:stretch">'
      + '<div style="display:flex;justify-content:space-between"><b style="font-size:12.5px">اتبعتها واتساب فعلًا</b>'
      + '<span style="font-size:11.5px;color:#7a8697">' + ar(t.contacted) + ' من ' + ar(t.assigned) + '</span></div>'
      + '<div style="height:8px;border-radius:99px;background:#eee7d6;margin-top:9px;overflow:hidden">'
      + '<i style="display:block;height:100%;width:' + Math.round((t.contacted / Math.max(1, t.assigned)) * 100) + '%;background:#e0a93b"></i></div>'
      + '<span style="font-size:11px;color:#c0392b;margin-top:7px">' + ar(Math.max(0, t.assigned - t.contacted)) + ' رقم متوزع ولسه ما اتبعتلوش</span></div>'
      + '</div>';
    return html;
  }

  function rowHTML(r) {
    var st = r.outcome ? ['تم', 'g'] : (r.contacted_at ? ['اتبعت', 'a'] : ['جديد', 'n']);
    if (r.next_follow_up && !r.outcome) st = ['متابعة', 'r'];
    return '<div class="lx-row" data-lead="' + esc(r.id) + '">'
      + '<div class="t"><div><b>' + esc(r.name) + '</b>'
      + '<div class="m">' + esc(r.business_type || '') + (r.city ? ' · ' + esc(r.city) : '') + '</div></div>'
      + '<span class="lx-tag ' + st[1] + '">' + st[0] + '</span></div>'
      + '<div class="ph">' + esc(r.phone || '') + '</div>'
      + '<div class="m">' + (r.next_follow_up ? 'أخر متابعة: ' + esc(String(r.next_follow_up).slice(0, 10)) : 'لسه ما اتبعتش') + '</div>'
      + '</div>';
  }
  function agentRowHTML(r) {
    /* مفيش كارت تاني: نفس الكارت اللي في الليدز بالظبط */
    return '<div class="lx-crow">' + cardHTML(r, false) + '</div>';
  }

  /* ===== الرجوع خطوة واحدة لورا، مش لأول صفحة =====
     محمد: «لو دوست عليه بيجيب لي الصفحة الأولى». الشاشات كانت بتتنقل بحالة واحدة و`back()` بيرجّع
     أب ثابت لكل شاشة. دلوقتي فيه ستاك حقيقي + history.pushState، فزرار الرجوع في الواجهة وزرار
     الأندرويد بيرجعوا لنفس المكان اللي جه منه. */
  var STACK = [], NAVING = false;
  function go(scr, arg) {
    /* ===== الشريط الواحد لازم يفضل عامل «الليدز» · THE ONE BAR STAYS ON LEADS =====
       بعد ما بقى فيه شريط واحد (بتاع الشل)، الشل بيرسم التحديد من الراوت بتاعه — والراوت لسه
       «المكتب» والسكرين فوقه. كل تنقّل جوه الليدز بيعيد تعليم التبويب، وكمان بعد مهلة قصيرة
       عشان أي navRender متأخر مايمسحهاش. */
    try { if (window.__V5 && window.__V5.refresh) window.__V5.refresh(); } catch(e) {}
    if (!NAVING && CUR && scr !== CUR) STACK.push({ scr: CUR, arg: ARG });
    NAVING = false;
    try { history.pushState({ lx: STACK.length }, ''); } catch (e) {}
    CUR = scr; ARG = arg || null;
    perfStart(scr);
    if (scr === 'home') return loadHome();
    if (scr === 'people') return renderPeople();
    if (scr === 'person') return loadPerson(arg);
    if (scr === 'team') return loadTeam(arg);
    if (scr === 'drafts') return loadDrafts();
    if (scr === 'lead') return loadLead(arg);
    if (scr === 'board') return loadBoard();
    if (scr === 'mine') return loadMine();
    if (scr === 'researcher') return loadResearcher();
    if (scr === 'nums') return loadNums();
    if (scr === 'tree') return renderTree();
  }
  function back() {
    if (STACK.length) { var prev = STACK.pop(); NAVING = true; go(prev.scr, prev.arg); return true; }
    if (CUR === 'home') { close(); try { var o = document.querySelector('[data-nav="office"]'); if (o) o.className = 'nav on'; var l2 = document.querySelector('[data-nav="leads"]'); if (l2) l2.className = 'nav'; } catch(e) {} return true; }
    if (CUR === 'person') { go('people'); return true; }
    if (CUR === 'team') { go('people'); return true; }
    if (CUR === 'lead') { go(ARG && ARG.from ? ARG.from : 'home'); return true; }
    go('home'); return true;
  }

  /* ===== نداء واحد بدل تلاتة =====
     شاشة الليدز كانت بتضرب leads_home، وبعدها employees، وبعدها lead_events — تلات رحلات لسوبابيز
     ورا بعض، وكل رحلة على شبكة الموبايل بتتكلف ثانية تقريبًا. `leads_screen()` بترجع التلاتة في رد
     واحد. ولو النداء الجديد وقع لأي سبب، بنرجع للطريق القديم بالظبط — مفيش شاشة بتقف. */
  function prefetchScreen(force) {
    try {
      var c = window.__lxScreenCache;
      if (!force && c && Date.now() - c.at < 60000) return;
      if (!window.SB || !window.SB.rpc) return;
      rpcOnce('leads_screen').then(function (r) {
        if (r && r.data && r.data.home) { window.__lxScreenCache = { at: Date.now(), data: r.data }; saveScreenCache(r.data); }
      }, function () {});
    } catch (e) {}
  }
  /* ===== الشاشة متستناش الشل =====
     آخر رد ناجح بيتخزن على الجهاز. لما الشاشة تفتح، بتترسم منه فورًا (حتى لو الداتابيز بطيئة أو
     الشبكة واقعة)، وبعدها بتحدّث نفسها في الخلفية. الشاشة بقت بتعرض من قراءة الليدز بس. */
  function saveScreenCache(data) {
    try { localStorage.setItem('mj_leads_screen', JSON.stringify({ at: Date.now(), data: data })); } catch (e) {}
  }
  function readScreenCache(maxAgeMs) {
    try {
      var raw = localStorage.getItem('mj_leads_screen');
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.data || !o.data.home) return null;
      if (maxAgeMs && Date.now() - o.at > maxAgeMs) return null;
      return o;
    } catch (e) { return null; }
  }
  function applyHome(data, events) {
    if (CUR !== 'home') return false;
    HOME = data; ME = data.me;
    /* ===== شاشة واحدة لكل الأدوار =====
       This branch sent every sales account and every team leader back to the OLD leads screen. The old screen is a
       stub now (`openLeads` calls MJ_LEADS.open() and returns), so the new screen opened, closed itself, asked for
       the old one, and nothing happened: Walid and the whole sales team could not open leads at all. Every role gets
       the new screen; access is decided by the capability that already hides the tab. */

    NAMEOF = {}; (data.people || []).forEach(function (p) { NAMEOF[p.person_id] = p.name; });
    window.__lxNames = 1;
    if (PT) PT.rpc = perfNow() - PT.t;
    body(homeHTML(HOME));
    perfMark('data', { rpc_ms: PT ? PT.rpc : null, people: (HOME.people || []).length, one: 1 });
    loadActs(events);
    return true;
  }
  function loadHome() {
    body(top('الليدز', 'الأرقام والمتابعات', true) + '<div class="lx-wrap"><div class="lx-empty">بيحمّل…</div></div>');
    var c = window.__lxScreenCache || readScreenCache(0);
    if (c && c.data && c.data.home) {
      if (applyHome(c.data.home, c.data.events)) { prefetchScreen(true); return; }
    }
    rpcOnce('leads_screen').then(function (r) {
      if (r.error || !r.data || !r.data.home) return lxFailed('home');
      window.__lxScreenCache = { at: Date.now(), data: r.data };
      saveScreenCache(r.data);
      applyHome(r.data.home, r.data.events);
    }, function () { lxFailed('home'); });
  }
  

  /* نفس الرسم، بس بيدخل من برّه: الرئيسية بقت بتجيب الحركة مع نداء الشاشة الواحد، مش في طلب تاني */
  function paintActsBox(box, rows) {
if (!box) return;
if (!rows || !rows.length) { box.innerHTML = '<div class="lx-empty">مفيش حركة لسه</div>'; return; }
var painted = 0;
  box.innerHTML = rows.map(function (e) {
    var t = String(e.occurred_at || '').slice(11, 16);
    var k = e.kind === 'assignment' ? 'توزيع' : e.kind === 'whatsapp_out' ? 'إرسال' : e.kind === 'stage_change' ? 'مرحلة' : 'حركة';
    /* ===== صف من غير اسم مش صف يتشال =====
       محمد: «آخر حركة فاضية رغم إن فيه ١٧ متابعة النهاردة». السبب إن آخر صفوف lead_events
       actor_name وperson_id بتاعهم فاضي، والكود كان بيرمي الصف لو مفيش اسم — فالقايمة تطلع فاضية
       وهي فيها حركة. دلوقتي الحركة بتتعرض باسمها، والاسم لو موجود بيتحط قبله. */
    var who = e.actor_name || (NAMEOF[e.person_id] || '') || '';
    painted++;
    var line = [who, e.title || k].filter(Boolean).join(' ');
    if (e.body) line += ' — ' + e.body;
    /* ===== اللون على العنصر نفسه، مش على القاعدة =====
       «صفوف آخر حركة بيضا والنص فاتح». مفيش أي ملف CSS تاني بيلمس .lx-act، فبدل ما نفضل ندوّر
       على قاعدة بتغلب، اللون بيتحط inline على الصف وعلى النص جواه — الـinline بيكسب من غير
       !important ومن غير أي قوة زيادة. ومعاه سطر act-style بيسجل الـcomputed style الفعلي. */
    /* ===== الصف بلون الشاشة، مش أبيض عليها =====
       الشاشة كحلي (#152537) من 1.6.57، وصفوف «آخر حركة» كانت بتتحقن inline بـ`background:#fff` من إصلاح
       قديم كان بيحل مشكلة تانية (صف أبيض ونص فاتح مش مقروء). النتيجة على الثيم الغامق: مربعات بيضا بالكامل
       وسط شاشة كحلية. اللون بقى لون الكروت التانية على نفس الشاشة (#1D3147) والنص #EAF1F8 والوقت #9FB2C7 —
       نفس اللي `.lx-card` و`.lx-prow` بيعملوه، عشان الصف يبقى ابن الشاشة. */
    var sty = 'background:#1D3147;color:#EAF1F8;border:1px solid #27405B' + (e.lead_id ? ';cursor:pointer' : '');
    return '<div class="lx-act"' + (e.lead_id ? ' data-lead="' + esc(e.lead_id) + '" role="button" tabindex="0"' : '') + ' style="' + sty + '">'
      + '<i style="color:#9FB2C7">' + esc(t) + '</i>'
      + '<b style="color:#EAF1F8">' + esc(line) + '</b></div>';
  }).join('');
  if (!painted) box.innerHTML = '<div class="lx-empty">مفيش حركة بأسماء معروفة</div>';
  actStyleLog(box);
  }

  function loadActs(pre) {
    var box = el('lx-acts'); if (!box) return;
    if (pre && pre.length) { paintActsBox(box, pre); return; }
    /* A QUERY THAT NEVER ANSWERS MUST NOT READ AS «بيحمّل» FOR EVER. Six seconds and the box says the truth:
       there is no activity to show. The answer, when it comes, still paints over this. */
    setTimeout(function () {
      try {
        if (box && box.isConnected && /بيحمّل/.test(box.textContent))
          box.innerHTML = '<div class="lx-empty">مفيش حركة بأسماء معروفة</div>';
      } catch (e) {}
    }, 5000);
    db().from('lead_events').select('id,kind,title,body,occurred_at,actor_name,person_id,lead_id').order('occurred_at', { ascending: false }).limit(6).then(function (r) {
      var rows = (r && r.data) || [];
      if (!rows.length) { box.innerHTML = '<div class="lx-empty">مفيش حركة لسه</div>'; return; }
      paintActsBox(box, rows);
    }, function () {
      /* AN ERROR IS NOT AN EMPTY LIST. It says so, and it offers the retry, because a silent «مفيش حركة» on a
         failed read is the same lie as a spinner that never stops. */
      box.innerHTML = '<div class="lx-empty">مش قادر أجيب الحركة<br><br>'
        + '<button class="lx-btn line" id="lx-acts-retry" style="max-width:180px;margin:0 auto">حاول تاني</button></div>';
      var b = el('lx-acts-retry');
      if (b) b.onclick = function () { box.innerHTML = '<div class="lx-empty">بيحمّل…</div>'; loadActs(); };
    });
  }

  /* الألوان الفعلية اللي المتصفح طبقها على الصف — من الرقم مش من اللقطة */
  function actStyleLog(box) {
    if (window.__MJ_DEBUG_WRITES !== true) return;   /* التشخيص مقفول */
    try {
      var a = box.querySelector('.lx-act');
      if (!a) return;
      var b = a.querySelector('b');
      var cs = getComputedStyle(a), cb = b ? getComputedStyle(b) : null;
      db().from('debug_log').insert({ phase: 'act-style', extra: {
        bg: cs.backgroundColor, color: cs.color, fs: cs.fontSize,
        bcolor: cb ? cb.color : null, bbg: cb ? cb.backgroundColor : null,
        n: box.querySelectorAll('.lx-act').length, lead: a.getAttribute('data-lead') || ''
      } }).then(function () {}, function () {});
    } catch (e) {}
  }
  /* ===== الشجرة — محمد فوق، تحته التيم ليدرز، وتحت كل واحد فريقه =====
     الصور من نفس مصدر المكتب (window.__V5.portraitOf)، والأرقام من leads_home. الشجرة بتنزل عمودي على
     الموبايل: العقدة، وتحتها فروعها بخط. */
  function treeNode(pid, cls, byId) {
    var p = byId[pid] || { name: pid };
    var img = '';
    try { if (window.__V5 && typeof window.__V5.portraitOf === 'function') img = window.__V5.portraitOf({ id: pid, portrait: p.portrait || '' }) || ''; } catch (e) {}
    var av = img ? '<img src="' + esc(img) + '" alt="">' : '<span>' + esc((p.name || '؟').slice(0, 1)) + '</span>';
    return '<div class="tr-node ' + cls + '" data-person="' + esc(pid) + '">'
      + '<div class="tr-av">' + av + '</div>'
      + '<div class="tr-b"><b>' + esc(p.name || pid) + '</b><i>' + esc(roleAr(p.role_key)) + '</i>'
      + '<div class="tr-nums"><span>' + num(p.assigned) + ' رقم</span><span>' + num(p.sent) + ' اتبعت</span>'
      + '<span class="' + (p.due ? 'late' : '') + '">' + num(p.due) + ' متأخر</span></div></div></div>';
  }

  var TREE_WAIT = 0;
  function renderTree() {
    /* THE TREE CANNOT BE DRAWN FROM AN EMPTY ANSWER. HOME.people arrives after the first paint, and drawing
       before it produced «٠ حد · ٠ تيم» with everyone under «من غير تيم». Wait for it, then draw once. */
    if (!HOME || !((HOME.people || []).length)) {
      if (TREE_WAIT > 12) return body(top('الفريق', '', true) + '<div class="lx-wrap"><div class="lx-empty">مش قادر أجيب الفريق دلوقتي</div></div>');
      TREE_WAIT++;
      body(top('الفريق', 'بيحمّل…', true) + '<div class="lx-wrap"><div class="lx-empty">بيحمّل…</div></div>');
      loadHome();
      setTimeout(renderTree, 700);
      return;
    }
    TREE_WAIT = 0;
    var ps = HOME.people || [];
    var byId = {}; ps.forEach(function (p) { byId[p.person_id] = p; });
    var jobs = [];
    if (!TEAMOF) jobs.push(db().from('lead_teams').select('lead_owner,member').then(function (r) {
      TEAMOF = {};
      ((r && r.data) || []).forEach(function (x) { (TEAMOF[x.member] = TEAMOF[x.member] || []).push(x.lead_owner); });
    }, function () { TEAMOF = {}; }));
    body(top('الفريق', 'مين معاه كام رقم', true) + '<div class="lx-wrap"><div class="lx-empty">بيحمّل…</div></div>');
    Promise.all(jobs).then(function () {
      var leaders = [];
      Object.keys(TEAMOF).forEach(function (m) {
        TEAMOF[m].forEach(function (o) { if (leaders.indexOf(o) < 0) leaders.push(o); });
      });
      /* NO TEAM TABLE, NO EMPTY TREE: if lead_teams gives nothing back, the roles still say who leads —
         saleslead is a team leader and sales sit under him. The tree says which source it used. */
      var fromRoles = false;
      if (!leaders.length) {
        fromRoles = true;
        leaders = ps.filter(function (p) { return p.role_key === 'saleslead'; }).map(function (p) { return p.person_id; });
        TEAMOF = TEAMOF || {};
        leaders.forEach(function (L) {
          ps.filter(function (p) { return p.role_key === 'sales'; }).forEach(function (p) {
            (TEAMOF[p.person_id] = TEAMOF[p.person_id] || []).push(L);
          });
        });
      }
      var ownerId = (ps.filter(function (p) { return p.role_key === 'owner'; })[0] || { person_id: 'p-mj-owner' }).person_id;
      /* المدير مبيتشالش من الشجرة: كان بيتفلتر مع الـowner فيختفي أنس تمامًا. المدير بيتعرض فرع لوحده تحت المالك. */
      var mgrs = ps.filter(function (p) { return p.role_key === 'manager' && p.person_id !== ownerId; }).map(function (p) { return p.person_id; });
      var teamLeaders = leaders.filter(function (x) { return x !== ownerId; });
      var kids = mgrs.concat(teamLeaders.filter(function (x) { return mgrs.indexOf(x) < 0; }));
      var html = top('الفريق', num(ps.length) + ' حد · ' + num(teamLeaders.length) + ' تيم', true)
        + '<div class="lx-wrap"><div class="tr">'
        + treeNode(ownerId, 'root', byId)
        + '<div class="tr-kids">';
      kids.forEach(function (L) {
        var mem = Object.keys(TEAMOF).filter(function (m) { return TEAMOF[m].indexOf(L) >= 0; });
        html += '<div class="tr-branch">' + treeNode(L, 'lead', byId)
          + '<div class="tr-kids">' + mem.map(function (m) { return treeNode(m, 'leaf', byId); }).join('') + '</div></div>';
      });
      var loose = ps.filter(function (p) {
        var id = p.person_id;
        if (id === ownerId || kids.indexOf(id) >= 0) return false;
        if (p.role_key === 'owner' || p.role_key === 'manager') return false;
        return Object.keys(TEAMOF).indexOf(id) < 0;
      });
      if (loose.length) {
        html += '<div class="tr-branch">' + '<div class="tr-node lead" style="pointer-events:none"><div class="tr-av"><span>؟</span></div><div class="tr-b"><b>من غير تيم</b><i>محتاجين توزيع</i></div></div>'
          + '<div class="tr-kids">' + loose.map(function (p) { return treeNode(p.person_id, 'leaf', byId); }).join('') + '</div></div>';
      }
      html += '</div></div></div>';
      body(html);
    });
  }

  /* ===== كل الأرقام — قايمة واحدة بصفحات =====
     الرقم · النشاط · متعيّن لمين · في تيم مين · آخر حركة. الصفحة بتقرا leads_list بصفحات ٥٠ صف،
     ومبتجيبش الـ٧٩٣٠ مرة واحدة. أسماء الناس من employees، والتيمات من lead_teams، وآخر حركة من
     lead_events للصفوف اللي على الشاشة بس. */
  var NUMS = { rows: [], off: 0, q: '', total: 0, busy: false, city: '', biz: '', person: '', state: '', ft: false, cl: {}, group: 'person' };
  var FACETS = { cities: [], biz: [] };
  /* ===== STATE_LABEL كان مستخدم ومش معرّف · A MISSING CONSTANT BLOCKED THE WHOLE SCREEN =====
     `filtBarInner()` بيبني خيارات الحالة من `STATE_LABEL`، والثابت ده مش موجود في الملف خالص. النتيجة:
     `paintNums()` بيرمي `ReferenceError: STATE_LABEL is not defined` قبل ما يكتب أي HTML، فالشاشة تفضل
     على «بيحمّل…» للأبد — وده اللي محمد شافه على ٧٨٧٣ رقم. مش استعلام بطيء: `leads_nums` بيرجع في
     ٠.٤-٠.٨ ثانية (مقاس من الصفحة نفسها). */
  /* ===== «مش متكلم» كانت تسمية غلط =====
     الحالة 'new' في `leads_filter` معناها `assigned_to is null` — يعني **غير متعين**، مش «مش متكلم».
     محمد بيدوّر على الأرقام اللي مش متعينة، والاسم ده كان بيخبّيها. */
  var STATE_LABEL = [['', 'كل الحالات'], ['new', 'غير متعين'], ['distributed', 'متوزّع ومش متكلم'], ['followup', 'محتاج متابعة'], ['done', 'اتكلم وخلص']];
  /* الفلاتر بتفضل محفوظة لما تخرج وترجع للشاشة */
  try { var _sf = JSON.parse(localStorage.getItem('mj_leads_filters') || '{}');
    ['q','city','biz','person','state'].forEach(function (k) { if (_sf[k]) NUMS[k] = _sf[k]; }); } catch (e) {}
  function saveFilters() { try { localStorage.setItem('mj_leads_filters', JSON.stringify({ q: NUMS.q, city: NUMS.city, biz: NUMS.biz, person: NUMS.person, state: NUMS.state })); } catch (e) {} }
  var TEAMOF = null;

  /* ===== نداء واحد للشاشة كلها =====
     «كل الأرقام» كانت بتضرب تلات طلبات مع بعض: lead_teams + leads_facets + leads_filter. على شبكة
     موبايل تلات رحلات متوازية لسه تلات رحلات. `leads_nums()` بترجع التلاتة في رد واحد. */
  function loadNums(more) {
    /* ===== الصفوف اللي على الجهاز بتترسم قبل الشبكة =====
       «كل الأرقام» كانت ٨.١ ثانية على شاشة بيضا. دلوقتي لو فيه صفوف من فتحة سابقة، بتترسم فورًا
       وفوقها سطر صغير إنها بتتحدّث، والقراءة الجديدة بتحل مكانها لما توصل. */
    var hadCache = !!(window.__lxNumsCache && window.__lxNumsCache.length);
    if (!more) {
      NUMS.off = 0;
      NUMS.rows = [];
      if (hadCache) {
        NUMS.rows = window.__lxNumsCache.slice();
        NUMS.total = window.__lxNumsTotal || NUMS.rows.length;
        paintNums();
        paintNumsStale();
        /* الكاش اترسم على الشاشة؛ القراءة الجديدة بتبني القايمة من أول وجديد عشان مايتكررش صف */
        NUMS.rows = [];
        NUMS.off = 0;
      }
    }
    if (NUMS.busy) return;
    NUMS.busy = true;
    /* ===== الشاشة مابتتقفلش على سبينر · THE SCREEN NEVER GOES BLANK =====
       السطر ده كان بيمسح الصفوف المرسومة من الكاش ويحطّ «بيحمّل…» في نص الشاشة، فمحمد يشوف شاشة فاضية
       لحد ما الرد يوصل. الهيدر بقى بيترسم فورًا، والصفوف اللي على الجهاز تفضل مكانها. */
    if (!more && !hadCache) body(top('كل الأرقام', 'بيحمّل…', true)
      + '<div class="lx-wrap"><div id="lx-nrows"><div class="lx-empty">بيحمّل…</div></div></div>');
    /* ===== الأعداد الحقيقية لكل شخص · REAL TOTALS, NOT PAGE TOTALS =====
       هيدر المجموعة كان بيكتب عدد الصفوف المحمّلة، فمحمد شاف «مش متعين ١٢» جنب «٧٨٧٣ غير موزع»
       وده مستحيل. `leads_counts` بتعمل count(group by assigned_to) على كل الليدز بنفس فلاتر
       الشاشة، وبتوصل في رحلة واحدة موازية. لو ماوصلتش، الهيدر بيفضل على عدد الصفوف زي الأول. */
    rpcOnce('leads_counts', {
      p_q: NUMS.q || null, p_city: NUMS.city || null, p_business: NUMS.biz || null,
      p_person: NUMS.person || null, p_state: NUMS.state || null }).then(function (rc) {
      var c = (rc && rc.data) || {};
      NUMS.pc = c.counts || null; NUMS.pcTotal = c.total || 0;
      paintGroupCounts();
    }, function () {});

    rpcOnce('leads_nums', {
      p_q: NUMS.q || null, p_city: NUMS.city || null, p_business: NUMS.biz || null,
      p_person: NUMS.person || null, p_state: NUMS.state || null,
      p_limit: 30, p_offset: NUMS.off }).then(function (r) {
      if (r.error || !r.data || !r.data.filter) { NUMS.busy = false; return lxFailed('nums'); }
      var d = r.data, f = d.filter || {};
      NUMS.rows = NUMS.rows.concat(f.rows || []);
      NUMS.off += (f.rows || []).length;
      NUMS.total = f.total || 0;
      if (d.facets) { FACETS.cities = d.facets.cities || FACETS.cities; FACETS.biz = d.facets.biz || FACETS.biz; }
      if (!TEAMOF) {
        TEAMOF = {};
        (d.teams || []).forEach(function (x) { (TEAMOF[x.member] = TEAMOF[x.member] || []).push(x.lead_owner); });
      }
      NUMS.busy = false;
      try { window.__lxNumsCache = NUMS.rows.slice(0, 200); window.__lxNumsTotal = NUMS.total; } catch (e) {}
      paintNums();
      perfMark('data', { rows: NUMS.rows.length, total: NUMS.total, one: 1 });
    }, function () { NUMS.busy = false; lxFailed('nums'); });
  }

  /* ===== مفيش شاشة ليدز قديمة تاني =====
     `loadHomeLegacy` و`loadNumsLegacy` كانوا بيرجعوا الشاشة القديمة («الأرقام والمتابعات») لما النداء
     يفشل — وده اللي محمد كان بيشوفه ويقول «بيفتح الصفحة القديمة». اتشالوا. لو النداء فشل، بنقوله سطر
     واحد واضح وزرار محاولة تانية، ومفيش أي مسار بيروح لشاشة تانية. */
  function lxFailed(kind) {
    try { NUMS.busy = false; } catch (e) {}
    var msg = kind === 'home' ? 'مش قادر أجيب أرقام الليدز دلوقتي' : 'مش قادر أجيب الأرقام دلوقتي';
    body(top('الليدز', 'جرّب تاني', true) +
      '<div class="lx-wrap"><div class="lx-empty">' + msg + ' — جرّب تاني</div>' +
      '<div style="padding:14px"><button class="lx-btn" data-lx-retry="1" style="width:100%;padding:12px;border-radius:12px;border:0;background:#1f3a55;color:#fff;font-weight:700">جرّب تاني</button></div></div>');
    try {
      var b = document.querySelector('[data-lx-retry]');
      if (b) b.onclick = function () { try { if (kind === 'home') loadHome(); else loadNums(false); } catch (e) {} };
    } catch (e) {}
  }

  

  /* ===== كارت واحد في كل مكان =====
     «كل الأرقام» كانت بترسم صف مختلف عن كارت الليدز. دلوقتي هي نفس الدالة بالظبط — نفس الشكل ونفس
     الدوسة ونفس الأزرار. مفيش تنفيذ تاني. */
  /* ===== كل صف بيتعلّم =====
     محمد: «المفروض أقدر أعمل سيلكت وأعيّن». الصف بقى فيه دايرة تعليم، والصفوف المعلّمة بتفضل معلّمة
     لما الصفحة تترسم تاني لأن الحالة في `SEL` مش في الـDOM. */
  function numRowHTML(r) {
    var on = !!SEL[r.id];
    var pick = '<button class="lx-pick' + (on ? ' on' : '') + '" data-pickrow="' + esc(r.id) + '" aria-label="حدد الرقم" type="button">✓</button>';
    return '<div class="lx-crow' + (on ? ' sel' : '') + '" data-row="' + esc(r.id) + '">'
      + cardHTML(r, false, pick)
      + '<div class="m" id="la-' + esc(r.id) + '" hidden style="font-size:11px;color:#7a8697;padding:0 15px 10px"></div></div>';
  }
  function opt(v, label, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  var BIZQ = '';
  function bizOptions() {
    var list = FACETS.biz || [];
    var q = (BIZQ || '').trim();
    if (q) list = list.filter(function (b) { return String(b.v).indexOf(q) >= 0; });
    else list = list.slice(0, 40);
    var out = '<option value="">' + (q ? 'كل النتائج (' + num(list.length) + ')' : 'كل الأنشطة (الأكثر)') + '</option>';
    if (NUMS.biz && list.filter(function (b) { return b.v === NUMS.biz; }).length === 0) {
      out += '<option value="' + esc(NUMS.biz) + '" selected>' + esc(NUMS.biz) + '</option>';
    }
    return out + list.map(function (b) { return opt(b.v, b.v + ' (' + num(b.n) + ')', NUMS.biz); }).join('');
  }

  function filtBarInner() {
    var people = (HOME && HOME.people) || [];
    var h = '';
    h += '<select id="lx-f-city" class="lx-f"><option value="">كل المناطق</option>'
      + FACETS.cities.map(function (c) { return opt(c.v, c.v + ' (' + num(c.n) + ')', NUMS.city); }).join('') + '</select>';
    /* ١٠٨٧ نشاط في منسدلة واحدة مش عملية على موبايل: أول ٤٠ + خانة بحث جوه القايمة */
    h += '<input id="lx-f-bizq" class="lx-f" placeholder="ابحث في الأنشطة" autocomplete="off" value="' + esc(BIZQ) + '">';
    h += '<select id="lx-f-biz" class="lx-f">' + bizOptions() + '</select>';
    h += '<select id="lx-f-person" class="lx-f"><option value="">كل الموظفين</option>'
      + people.map(function (p) { return opt(p.person_id, p.name || p.person_id, NUMS.person); }).join('') + '</select>';
    h += '<select id="lx-f-state" class="lx-f">' + STATE_LABEL.map(function (x) { return opt(x[0], x[1], NUMS.state); }).join('') + '</select>';
    h += '<button id="lx-f-clear" class="lx-btn line" style="padding:8px 10px">مسح</button>';
    return h;
  }

  /* الفلتر النشط: العدّاد اللي على شريط الفلتر بيقول كام فلتر شغال، والعنوان بيقول النتيجة المفلترة */
  function activeFilters() {
    var n = 0;
    if (NUMS.city) n++;
    if (NUMS.biz) n++;
    if (NUMS.person) n++;
    if (NUMS.state) n++;
    if (NUMS.q) n++;
    return n;
  }
  function groupLabel(key) {
    if (NUMS.group === 'city') return key;
    return NAMEOF[key] || key;
  }
  function groupRows(rows) {
    var order = [], map = {};
    rows.forEach(function (r) {
      var key = NUMS.group === 'city' ? (r.city || 'بدون منطقة') : (r.assigned_to || 'مش متعيّن');
      if (!map[key]) { map[key] = []; order.push(key); }
      map[key].push(r);
    });
    return order.map(function (k) { return { key: k, rows: map[k] }; });
  }
  /* سطر صغير فوق الصفوف: دي آخر أرقام وصلت، وبنحدّثها دلوقتي */
  function paintNumsStale() {
    try {
      var box = el('lx-nrows');
      if (!box) return;
      var d = document.createElement('div');
      d.id = 'lx-stale';
      d.style.cssText = 'font-size:11px;color:#7a8697;padding:6px 2px 8px;text-align:center';
      d.textContent = 'دي آخر أرقام وصلت — بيحدّث…';
      box.parentNode.insertBefore(d, box);
      setTimeout(function () { try { d.remove(); } catch (e) {} }, 9000);
    } catch (e) {}
  }
  /* العدد اللي بيتكتب جنب اسم الشخص: الإجمالي الحقيقي من السيرفر، وعدد الصفوف لو لسه ماجاش */
  function grpCount(pcKey, fallback) {
    if (pcKey && NUMS.pc && NUMS.pc[pcKey] != null) return NUMS.pc[pcKey];
    return fallback;
  }
  function paintGroupCounts() {
    try {
      var gs = document.querySelectorAll('#lx-nrows .lx-grp');
      for (var i = 0; i < gs.length; i++) {
        var g = gs[i], key = g.getAttribute('data-pc');
        var sp = g.querySelector('.lx-grp-h span');
        if (!sp) continue;
        var n = grpCount(key, null);
        if (n != null) sp.textContent = num(n);
      }
    } catch (e) {}
  }
  function paintNums() {
    var shown = (document.getElementById('lx-nrows') || {}).childElementCount || NUMS.rows.length;
    var af = activeFilters();
    var sub = num(NUMS.rows.length) + ' معروض من ' + num(NUMS.total) + (af ? ' · بعد الفلتر' : '');
    var html = top('كل الأرقام', sub, true)
      + '<div class="lx-wrap">'
      + '<div class="lx-search"><input id="lx-nq" placeholder="ابحث بالاسم أو الرقم أو النشاط" autocomplete="off" value="' + esc(NUMS.q) + '"></div>'
      + '<div class="lx-ftoggle" id="lx-ftoggle"><b>فلتر</b>' + (af ? '<span>' + num(af) + '</span>' : '') + '<i style="font-style:normal;color:#7a8697">' + (NUMS.ft ? '▲' : '▼') + '</i></div>'
      + '<div class="lx-filters' + (NUMS.ft ? '' : ' hide') + '" id="lx-filters">' + filtBarInner() + '</div>'
      + '<div id="lx-nrows">' + NUMS.rows.map(function (r) { return ''; }).join('') + '</div>'
      + (NUMS.rows.length < NUMS.total ? '<button class="lx-btn gold" id="lx-more" style="width:100%;margin:10px 0">المزيد</button>' : '<div class="lx-empty">دي كل الأرقام</div>')
      + '<div class="lx-bar" id="lx-bar" style="display:none"></div>'
      + '</div>';
    body(html);
    /* الصفوف بتترسم مجموعات، كل مجموعة بهيدرها وعدّادها وبتتقفل لوحدها */
    var nrows = el('lx-nrows');
    if (nrows) {
      var groups = groupRows(NUMS.rows);
      nrows.innerHTML = groups.map(function (g, gi) {
        var closed = !!NUMS.cl[g.key];
        var pcKey = (NUMS.group === 'city') ? '' : (g.rows[0] && g.rows[0].assigned_to ? g.rows[0].assigned_to : '__none');
        return '<div class="lx-grp' + (closed ? ' closed' : '') + '" data-grp="' + esc(g.key) + '" data-pc="' + esc(pcKey) + '">'
          + '<div class="lx-grp-h"><b>' + esc(groupLabel(g.key)) + '</b><span>' + num(grpCount(pcKey, g.rows.length)) + '</span><i>▾</i></div>'
          + '<div class="lx-grp-b">' + g.rows.map(numRowHTML).join('') + '</div></div>';
      }).join('');
      Array.prototype.forEach.call(nrows.querySelectorAll('.lx-grp-h'), function (h) {
        h.onclick = function () {
          var wrap = h.parentNode;
          var key = wrap.getAttribute('data-grp');
          NUMS.cl[key] = !NUMS.cl[key];
          wrap.className = 'lx-grp' + (NUMS.cl[key] ? ' closed' : '');
        };
      });
    }
    var ft = el('lx-ftoggle');
    if (ft) ft.onclick = function () { NUMS.ft = !NUMS.ft; paintNums(); };
    var more = el('lx-more');
    if (more) more.onclick = function () { loadNums(true); };
    var q = el('lx-nq');
    if (q) q.onkeydown = function (ev) { if (ev.key === 'Enter') { NUMS.q = q.value.trim(); saveFilters(); loadNums(false); } };
    /* ===== البحث على السيرفر بـdebounce · SEARCH IS A SERVER QUERY =====
       كان البحث مش بيبعت غير لما يدوس Enter، فمحمد بيكتب وبيستنى ومفيش حاجة بتحصل. بقى بيبعت للسيرفر
       بعد ٤٠٠ ملّي ثانية من آخر حرف، مش على كل حرف. */
    if (q) {
      var qtmr = 0;
      q.oninput = function () {
        clearTimeout(qtmr);
        qtmr = setTimeout(function () {
          var v = q.value.trim();
          if (v === NUMS.q) return;
          NUMS.q = v; saveFilters(); loadNums(false);
        }, 400);
      };
    }
    var bq = el('lx-f-bizq');
    if (bq) {
      var tmr = 0;
      bq.oninput = function () {
        BIZQ = bq.value;
        clearTimeout(tmr);
        tmr = setTimeout(function () {
          var sel = el('lx-f-biz');
          if (sel) sel.innerHTML = bizOptions();
        }, 180);
      };
    }
    ['city','biz','person','state'].forEach(function (k) {
      var sel = el('lx-f-' + k);
      if (sel) sel.onchange = function () { NUMS[k] = sel.value; saveFilters(); loadNums(false); };
    });
    var clr = el('lx-f-clear');
    if (clr) clr.onclick = function () { NUMS.q = ''; NUMS.city = ''; NUMS.biz = ''; NUMS.person = ''; NUMS.state = ''; saveFilters(); loadNums(false); };
    /* ===== الصف اللي على الشاشة هو الكارت =====
       «كل الأرقام» بترجع صف كامل لكل ليد. بنحطه في الكاش، فلما محمد يدوس على صف الكارت بيفتح
       فورًا من غير أي رحلة شبكة — وبنقرا الصف الكامل في الخلفية ونحدّث الكارت لو وصل.
       قبل كده الدوسة كانت بتستنى قراءة من السيرفر، ومرة واحدة قعدت ٣٦ ثانية، فالشاشة قالت
       «القراءة اتأخرت» وهو شايف إن الزرار مش شغال. */
    try {
      window.__lxRows = window.__lxRows || {};
      NUMS.rows.forEach(function (r) { if (r && r.id) window.__lxRows[r.id] = r; });
    } catch (e) {}
    /* العدّاد بيتكتب من نفس الأرقام اللي اترسمت، ومحدّث بعد كل تحميل */
    try {
      var cnt = document.querySelector('#ldx .lx-ttl p');
      if (cnt) cnt.textContent = num(NUMS.rows.length) + ' معروض من ' + num(NUMS.total);
    } catch (e) {}
    /* ===== مش بنجيب «آخر حركة» في شاشة «كل الأرقام» =====
       كل فتحة كانت بتضرب طلب على lead_events بيرجّع لحد ٣٠٠ صف — عشرات الكيلوبايت في كل مرة،
       والنتيجة سطر رمادي صغير. اتشال. آخر حركة بتفضل في كارت الليد نفسه لما يتفتح. */
  }

  /* آخر حركة لكل صف معروض — طلب واحد للصفوف دي بس، مش طلب لكل ليد */
  function paintActs(rows) {
    var ids = rows.map(function (r) { return r.id; });
    if (!ids.length) return;
    db().from('lead_events').select('lead_id,kind,title,occurred_at').in('lead_id', ids).order('occurred_at', { ascending: false }).limit(300).then(function (r) {
      var seen = {};
      ((r && r.data) || []).forEach(function (e) {
        if (seen[e.lead_id]) return;
        seen[e.lead_id] = true;
        var box = el('la-' + e.lead_id);
        if (!box) return;
        var k = e.kind === 'assignment' ? 'توزيع' : e.kind === 'whatsapp_out' ? 'إرسال' : e.kind === 'stage_change' ? 'مرحلة' : (e.title || 'حركة');
        var when = String(e.occurred_at || '').slice(0, 10);
        box.hidden = false;
        box.textContent = 'آخر حركة: ' + k + (when ? ' · ' + when : '');
      });
    }, function () {});
  }

  function renderPeople() {
    if (!HOME) return loadHome();
    body(top('الفريق', 'شاشة الإدارة', true) + peopleHTML(HOME));
  }

  /* أعمدة القوائم العادية؛ تفاصيل الكارت نفسها تأتي من lead_card. */
  var LEAD_COLS = 'id,name,phone,business_type,city,address,wa_state,wa_message,next_follow_up,contacted_at,contact_outcome,assigned_to,google_rating,followers,priority,facebook_url,instagram_url';
  function paintLead(id, row) {
    OPEN_TAB[id] = OPEN_TAB[id] || 'ov';
    body(top(row.name || 'ليد', row.business_type || '', true) + '<div class="lx-wrap">' + cardHTML(row, true) + '</div>');
    if (OPEN_TAB[id] === 'log') loadLog(id);
  }
  /* ===== «الليد مش موجود» وهو موجود =====
     صفوف «آخر حركة» في الرئيسية بقت بتدي lead_id حقيقي (٥٠٦٣ صف في lead_events كلهم معاهم lead_id،
     وكلهم موجودين في leads — اتأكدنا منهم واحد واحد). بس الشاشة كانت بتدور على الليد في __lxRows،
     والكاش ده بيتملي من شاشة «أرقامي» والمسودات بس. يعني الدوسة كانت صح والليد كان موجود، والقايمة
     مكانت بتعرفه. دلوقتي لو مش في الكاش بنقراه من lead_card بصلاحية السيرفر، ونحطه في الكاش للمرة الجاية. */
  /* الصف الكامل من السيرفر: بيوصل بعد ما الكارت يفتح، وبيحدّثه لو لسه مفتوح على نفس الليد */
  function refreshLead(id) {
    db().rpc('lead_card', { p_lead_id: id }).then(function (r) {
      var msg = r && r.error ? String(r.error.message || r.error.code || r.error) : '';
      var prior = (window.__lxRows || {})[id] || {};
      if (msg.indexOf('not_visible') >= 0) {
        ['assignee_name', 'note', 'last_kind', 'last_title', 'last_body', 'last_at', 'last_actor'].forEach(function (k) { delete prior[k]; });
        if (CUR === 'lead' && ARG === id) paintLead(id, prior);
        return;
      }
      var x = r && r.data;
      if (Array.isArray(x)) x = x[0];
      if (!x || (r && r.error)) return;
      if (!x.outcome && x.contact_outcome) x.outcome = x.contact_outcome;
      window.__lxRows = window.__lxRows || {}; window.__lxRows[id] = x;
      if (CUR === 'lead' && ARG === id) paintLead(id, x);
    }, function () {});
  }
  function loadLead(id) {
    var row = (window.__lxRows || {})[id];
    if (row) { leadOpenLog(id, true, 0, 'cache'); paintLead(id, row); refreshLead(id); return; }
    var t0 = perfNow(), done = false;
    body(top('الليد', 'بيحمّل…', true) + '<div class="lx-wrap"><div class="lx-empty">بيحمّل…</div></div>');
    setTimeout(function () {
      if (done) return;
      var b = el('ldx-body');
      if (b && /بيحمّل/.test(b.textContent)) b.innerHTML = top('الليد', '', true) + '<div class="lx-wrap"><div class="lx-empty">القراءة بطيئة — جرّب تاني<br><br><button class="lx-btn line" id="lx-lead-retry" style="max-width:200px;margin:0 auto">حاول تاني</button></div></div>';
      var rb = el('lx-lead-retry');
      if (rb) rb.onclick = function () { loadLead(id); };
    }, 8000);
    db().rpc('lead_card', { p_lead_id: id }).then(function (r) {
      done = true;
      var msg = r && r.error ? String(r.error.message || r.error.code || r.error) : '';
      if (msg.indexOf('not_visible') >= 0) {
        leadOpenLog(id, false, perfNow() - t0, 'not_visible');
        body(top('الليد', '', true) + '<div class="lx-wrap"><div class="lx-empty">مش مسموح تشوف الرقم ده</div></div>'); return;
      }
      var x = r && r.data;
      if (Array.isArray(x)) x = x[0];
      if (!x || (r && r.error)) {
        leadOpenLog(id, false, perfNow() - t0, 'error');
        body(top('الليد', '', true) + '<div class="lx-wrap">' + err(r && r.error) + '</div>'); return;
      }
      if (!x.outcome && x.contact_outcome) x.outcome = x.contact_outcome;
      window.__lxRows = window.__lxRows || {}; window.__lxRows[id] = x;
      leadOpenLog(id, true, perfNow() - t0, 'lead_card');
      paintLead(id, x);
    }, function (e) {
      done = true;
      leadOpenLog(id, false, perfNow() - t0, 'error');
      body(top('الليد', '', true) + '<div class="lx-wrap">' + err(e) + '</div>');
    });
  }
  /* سطر واحد في debug_log عشان المرة الجاية اللي حد يدوس فيها يبان بالرقم: اتقرا ولا لأ، وكام مللي */
  function leadOpenLog(id, ok, ms, src) {
    if (window.__MJ_DEBUG_WRITES !== true) return;   /* التشخيص مقفول */
    try { db().from('debug_log').insert({ phase: 'lead-open', extra: { id: String(id || ''), ok: !!ok, ms: Math.round(ms || 0), src: src } }).then(function () {}, function () {}); } catch (e) {}
  }

  function loadDrafts() {
    body(top('محتاج قرار منك', 'مسودات رسايل مستنية موافقتك قبل الإرسال', true) + '<div class="lx-wrap"><div id="lx-drafts"><div class="lx-empty">بيحمّل…</div></div></div>');
    var cli = (window.SB && window.SB.from) ? window.SB : db();
    var done = false;
    setTimeout(function () { if (!done) { var b3 = el('lx-drafts'); if (b3) b3.innerHTML = '<div class="lx-empty">القراءة اتأخرت — اقفل وافتح تاني</div>'; } }, 8000);
    cli.from('leads').select('id,name,phone,business_type,wa_state,wa_message,next_follow_up,contacted_at,contact_outcome,assigned_to,google_rating,followers,priority,city').like('wa_state', 'مسودة%').limit(60).then(function (r) {
      done = true;
      var box = el('lx-drafts'); if (!box) return;
      if (r.error) return box.innerHTML = err(r.error);
      var rows = r.data || [];
      window.__lxRows = window.__lxRows || {}; rows.forEach(function (x) { window.__lxRows[x.id] = x; });
      try {
      /* ===== قراراتي وقرارات الفريق =====
         القايمة كانت واحدة مسطّحة. دلوقتي اتقسمت: اللي مستني محمد نفسه، واللي مستني حد في الفريق —
         وكل صف بيقول صاحبه وبيفتح صفحته. */
      var myPid = (ME && ME.person_id) || '';
      var mine = rows.filter(function (x) { return !myPid || x.assigned_to === myPid; });
      var team = rows.filter(function (x) { return myPid && x.assigned_to !== myPid; });
      function draftGroup(title, list, withWho) {
        if (!list.length) return '';
        return '<div class="lx-sec"><b>' + esc(title) + '</b><span>' + num(list.length) + '</span></div>' + list.map(function (x) {
          /* نفس الكارت بالظبط، ومعاه صف القرار بس */
          return '<div class="lx-crow">' + cardHTML(x, false)
            + (withWho ? '<div class="lc-m" data-person="' + esc(x.assigned_to || '') + '" style="color:#8fc0ff;padding:0 15px">مستنية: ' + esc(NAMEOF[x.assigned_to] || x.assigned_to || 'مش متعيّن') + ' ›</div>' : '')
            + '<div class="lc-acts three" style="padding:8px 15px 12px"><button class="primary" data-approve="' + esc(x.id) + '">موافق</button>'
            + '<button data-act="note" data-lead="' + esc(x.id) + '">تعديل</button>'
            + '<button data-reject="' + esc(x.id) + '">ارفض</button></div></div>';
        }).join('');
      }
      /* ===== ثلاث تقسيمات، وكل عضو لوحده =====
         محمد: «محتاج قرار منك / مستنية على الفريق / مش متعين» — كوم واحد ٥٧. المطلوب: اللي مستني محمد،
         واللي مستني الفريق، وكل عضو في قسم باسمه وعدّاده، والمش متعين في قسم لوحده. */
      var unassigned = team.filter(function (x) { return !x.assigned_to; });
      var byPerson = {};
      team.forEach(function (x) { if (x.assigned_to) { (byPerson[x.assigned_to] = byPerson[x.assigned_to] || []).push(x); } });
      var order = Object.keys(byPerson).sort(function (a, b) { return byPerson[b].length - byPerson[a].length; });
      var out = draftGroup('مستنية عليّ أنا', mine, false);
      order.forEach(function (pid) {
        out += draftGroup('مستنية على ' + (NAMEOF[pid] || pid), byPerson[pid], false);
      });
      out += draftGroup('مستنية — مش متعيّن', unassigned, false);
      box.innerHTML = rows.length ? out : '';
      } catch (e) { box.innerHTML = '<div class="lx-empty">' + esc(arErr(e, 'مش قادر أعرض الأرقام')) + '</div>'; }
    }, function (e) { var b2 = el('lx-drafts'); if (b2) b2.innerHTML = err(e); });
  }

  function loadTeam(pid) {
    var p = (HOME && (HOME.people || []).filter(function (x) { return x.person_id === pid; })[0]) || { name: 'التيم ليدر' };
    body(top('فريق ' + p.name, 'اختار عضو تشوف أرقامه', true) + '<div class="lx-wrap"><div id="lx-team"><div class="lx-empty">بيحمّل…</div></div></div>');
    db().rpc('leads_team_of', { p_lead: pid }).then(function (r) {
      var box = el('lx-team'); if (!box) return;
      if (r.error) return box.innerHTML = err(r.error);
      var t = r.data || {}, ms = t.members || [];
      var html = '<div class="lx-prow" data-person="' + esc(pid) + '">'
        + '<div class="av gold">' + esc((p.name || '؟').slice(0, 1)) + '</div>'
        + '<div class="b"><b>أرقام ' + esc(p.name) + ' نفسه</b><i>كل أرقامه</i></div>'
        + '<div class="n">' + num(t.own || 0) + '<small>رقم</small></div><div class="chev">›</div></div>'
        + '<div class="lx-sec"><b>الفريق</b><span>' + num(ms.length) + ' عضو</span></div>';
      html += ms.length ? ms.map(function (m) {
        return '<div class="lx-prow" data-person="' + esc(m.person_id) + '">'
          + '<div class="av">' + esc((m.name || '؟').slice(0, 1)) + '</div>'
          + '<div class="b"><b>' + esc(m.name) + '</b><i>' + esc(roleAr(m.role_key)) + '</i>'
          + '<div class="tags"><span class="lx-tag a">اتبعت ' + num(m.sent) + '</span>'
          + '<span class="lx-tag r">متابعة ' + num(m.due) + '</span></div></div>'
          + '<div class="n">' + num(m.assigned) + '<small>رقم</small></div><div class="chev">›</div></div>';
      }).join('') : '<div class="lx-empty">مفيش أعضاء في فريقه لسه</div>';
      box.innerHTML = html;
    }, function () { var b2 = el('lx-team'); if (b2) b2.innerHTML = '<div class="lx-empty">مش قادر أجيب الفريق</div>'; });
  }

  /* ===== تقييم الموظف من شغله، مش من رأي =====
     القاعدة مكتوبة هنا مرة واحدة، فالشغل نفسه بياخد نفس التقييم دايمًا:
       التواصل = contacted / assigned
       الرد     = replied / contacted
       التحويل  = converted / contacted
       الالتزام = 1 - (late / due)
       الدرجة = 0.35×التواصل + 0.30×الرد + 0.25×التحويل + 0.10×الالتزام
     أقل من 0.35 ضعيف · أقل من 0.55 متوسط · أقل من 0.75 قوي · 0.75+ ممتاز
     وأقل من ٢٠ ليد مسند = «بيانات قليلة» — مفيش تقييم على شغل مش موجود. */
  function ratingOf(st) {
    var assigned = Number(st.assigned || 0);
    if (assigned < 20) return { key: 'na', label: 'بيانات قليلة', color: '#7a8697' };
    var contacted = Number(st.contacted || 0);
    var replied = Number(st.replied || 0);
    var converted = Number(st.converted || 0);
    var due = Number(st.due || 0), late = Number(st.late || 0);
    var c = assigned ? contacted / assigned : 0;
    var r = contacted ? replied / contacted : 0;
    var v = contacted ? converted / contacted : 0;
    var on = due ? Math.max(0, 1 - late / due) : 1;
    var score = 0.35 * c + 0.30 * r + 0.25 * v + 0.10 * on;
    if (score < 0.35) return { key: 'weak', label: 'ضعيف', color: '#d9756b', score: score };
    if (score < 0.55) return { key: 'mid', label: 'متوسط', color: '#d9a94e', score: score };
    if (score < 0.75) return { key: 'strong', label: 'قوي', color: '#63c48b', score: score };
    return { key: 'top', label: 'ممتاز', color: '#3fae6f', score: score };
  }
  function statsFor(pid) {
    var list = window.__lxPeopleStats || [];
    for (var i = 0; i < list.length; i++) if (list[i].person_id === pid) return list[i];
    return null;
  }
  function loadPeopleStats() {
    if (window.__lxPeopleStats) return Promise.resolve(window.__lxPeopleStats);
    return rpcOnce('leads_people_stats').then(function (r) {
      window.__lxPeopleStats = (r && r.data) || [];
      return window.__lxPeopleStats;
    }, function () { window.__lxPeopleStats = []; return []; });
  }
  function statHeader(st, title) {
    var rt = ratingOf(st);
    var cells = [['مسند', st.assigned], ['اتواصل', st.contacted], ['رد', st.replied], ['مهتم', st.converted], ['متابعة', st.due], ['متأخر', st.late]];
    return '<div class="lx-pstats">'
      + '<div class="lx-pstats-h"><b>' + esc(title) + '</b><span style="background:' + rt.color + '22;color:' + rt.color + ';border-radius:9px;padding:3px 9px;font-size:11px;font-weight:800">' + esc(rt.label) + '</span></div>'
      + '<div class="lx-strip">' + cells.map(function (c) {
          return '<div><b>' + num(c[1]) + '</b><span>' + esc(c[0]) + '</span></div>';
        }).join('') + '</div></div>';
  }

  function loadPerson(pid) {
    var p = (HOME && (HOME.people || []).filter(function (x) { return x.person_id === pid; })[0]) || { name: 'الموظف' };
    body(top('أرقام ' + (p.name || 'الموظف'), 'بيحمّل…', true) + '<div class="lx-wrap"><div class="lx-empty">بيحمّل…</div></div>');
    loadPeopleStats().then(function () {
      var st = statsFor(pid) || { assigned: p.assigned || 0, contacted: p.sent || 0, replied: p.replied || 0, converted: 0, due: p.due || 0, late: 0 };
      /* ===== صفحة واحدة للشخص، لنفسه ولغيره =====
         نفس الصفحة بيفتحها المدير من «الفريق» وبيعرضها الموظف على نفسه: قرارات مستنية، متابعات
         مستنية، وشغله بالأرقام والتقييم. مفيش نسختين. */
      var cli = (window.SB && window.SB.from) ? window.SB : db();
      var draftsP = cli.from('leads').select(LEAD_COLS).eq('assigned_to', pid).like('wa_state', 'مسودة%').limit(30);
      var dueP = cli.from('leads').select(LEAD_COLS).eq('assigned_to', pid).not('next_follow_up', 'is', null).lte('next_follow_up', new Date().toISOString()).limit(30);
      return Promise.all([rpcOnce('leads_nums', { p_person: pid, p_limit: 30, p_offset: 0 }), draftsP, dueP]).then(function (res) {
        var r = res[0], dr = res[1], du = res[2];
        var d = (r && r.data) || {};
        var rows = (d.filter && d.filter.rows) || [];
        var drafts = (dr && dr.data) || [], dues = (du && du.data) || [];
        window.__lxRows = window.__lxRows || {};
        rows.concat(drafts, dues).forEach(function (x) { if (x && x.id) window.__lxRows[x.id] = x; });
        var html = statHeader(st, p.name || 'الموظف');
        if (drafts.length) html += '<div class="lx-sec"><b>قرارات مستنية منه</b><span>' + num(drafts.length) + '</span></div>'
          + drafts.map(function (x) { return cardHTML(x, false); }).join('');
        if (dues.length) html += '<div class="lx-sec"><b>متابعات مستنية</b><span>' + num(dues.length) + '</span></div>'
          + dues.map(function (x) { return cardHTML(x, false); }).join('');
        html += '<div class="lx-sec"><b>شغله</b><span>' + num(rows.length) + ' رقم</span></div>'
          + (rows.length ? rows.map(function (x) { return cardHTML(x, false); }).join('') : '<div class="lx-empty">مفيش أرقام مسندة له لسه</div>');
        body(top((pid === ((ME || {}).person_id || '') ? 'أرقامي' : 'صفحة ' + (p.name || 'الموظف')), num(st.assigned || 0) + ' رقم مسند', true)
          + '<div class="lx-wrap">' + html + '</div>');
      }, function (e) {
        body(top('أرقام ' + (p.name || 'الموظف'), '', true) + '<div class="lx-wrap">' + statHeader(st, p.name || 'الموظف') + err(e) + '</div>');
      });
    });
  }

  /* ===== تقييم الموظف من شغله، مش من رأي =====
     القاعدة مكتوبة هنا مرة واحدة، فالشغل نفسه بياخد نفس التقييم دايمًا:
       التواصل = contacted / assigned
       الرد     = replied / contacted
       التحويل  = converted / contacted
       الالتزام = 1 - (late / due)
       الدرجة = 0.35×التواصل + 0.30×الرد + 0.25×التحويل + 0.10×الالتزام
     أقل من 0.35 ضعيف · أقل من 0.55 متوسط · أقل من 0.75 قوي · 0.75+ ممتاز
     وأقل من ٢٠ ليد مسند = «بيانات قليلة» — مفيش تقييم على شغل مش موجود. */
  function ratingOf(st) {
    var assigned = Number(st.assigned || 0);
    if (assigned < 20) return { key: 'na', label: 'بيانات قليلة', color: '#7a8697' };
    var contacted = Number(st.contacted || 0);
    var replied = Number(st.replied || 0);
    var converted = Number(st.converted || 0);
    var due = Number(st.due || 0), late = Number(st.late || 0);
    var c = assigned ? contacted / assigned : 0;
    var r = contacted ? replied / contacted : 0;
    var v = contacted ? converted / contacted : 0;
    var on = due ? Math.max(0, 1 - late / due) : 1;
    var score = 0.35 * c + 0.30 * r + 0.25 * v + 0.10 * on;
    if (score < 0.35) return { key: 'weak', label: 'ضعيف', color: '#d9756b', score: score };
    if (score < 0.55) return { key: 'mid', label: 'متوسط', color: '#d9a94e', score: score };
    if (score < 0.75) return { key: 'strong', label: 'قوي', color: '#63c48b', score: score };
    return { key: 'top', label: 'ممتاز', color: '#3fae6f', score: score };
  }
  function statsFor(pid) {
    var list = window.__lxPeopleStats || [];
    for (var i = 0; i < list.length; i++) if (list[i].person_id === pid) return list[i];
    return null;
  }
  function loadPeopleStats() {
    if (window.__lxPeopleStats) return Promise.resolve(window.__lxPeopleStats);
    return rpcOnce('leads_people_stats').then(function (r) {
      window.__lxPeopleStats = (r && r.data) || [];
      return window.__lxPeopleStats;
    }, function () { window.__lxPeopleStats = []; return []; });
  }
  function statHeader(st, title) {
    var rt = ratingOf(st);
    var cells = [['مسند', st.assigned], ['اتواصل', st.contacted], ['رد', st.replied], ['مهتم', st.converted], ['متابعة', st.due], ['متأخر', st.late]];
    return '<div class="lx-pstats">'
      + '<div class="lx-pstats-h"><b>' + esc(title) + '</b><span style="background:' + rt.color + '22;color:' + rt.color + ';border-radius:9px;padding:3px 9px;font-size:11px;font-weight:800">' + esc(rt.label) + '</span></div>'
      + '<div class="lx-strip">' + cells.map(function (c) {
          return '<div><b>' + num(c[1]) + '</b><span>' + esc(c[0]) + '</span></div>';
        }).join('') + '</div></div>';
  }

  var BOARD = [['new', 'جديدة مستنية توزيع'], ['distributed', 'موزعة'], ['followup', 'محتاجة متابعة'], ['done', 'خلصت']];
  function loadBoard() {
    body(top('بورد التوزيع', 'اختر أرقام ووزّعها', true) + '<div class="lx-wrap"><div class="lx-cols" id="lx-cols">'
      + '<div class="lx-empty">بيحمّل…</div></div></div><div class="lx-bar" id="lx-bar" style="display:none"></div>');
    var out = '', pending = BOARD.length;
    BOARD.forEach(function (b) {
      db().rpc('leads_list', { p_bucket: b[0], p_limit: 30, p_offset: 0 }).then(function (r) {
        var rows = (r.data && r.data.rows) || [];
        var tot = (r.data && r.data.total) || 0;
        out += '<div class="lx-col" data-col="' + b[0] + '"><h4>' + b[1] + '<em>' + tot + '</em></h4>'
          + (rows.length ? rows.map(function (x) {
              return '<div class="c" data-pick="' + esc(x.id) + '"><b>' + esc(x.name) + '</b><span>' + esc(x.phone || '') + '</span></div>';
            }).join('') : '<div class="lx-empty" style="padding:12px">فاضي</div>')
          + '</div>';
        if (--pending === 0) { var c = el('lx-cols'); if (c) c.innerHTML = out; }
      }, function () { if (--pending === 0) { var c2 = el('lx-cols'); if (c2) c2.innerHTML = out; } });
    });
  }

  function loadMine() {
    body(top('الليدز بتاعي', 'أرقامي أنا بس', true) + '<div class="lx-wrap"><div id="lx-list"><div class="lx-empty">بيحمّل…</div></div></div>');
    db().rpc('leads_list', { p_bucket: 'all', p_limit: 60, p_offset: 0 }).then(function (r) {
      var box = el('lx-list'); if (!box) return;
      if (r.error) return box.innerHTML = err(r.error);
      var rows = (r.data && r.data.rows) || [];
      window.__lxRows = {}; rows.forEach(function (x) { window.__lxRows[x.id] = x; });
      box.innerHTML = rows.length ? rows.map(cardHTML).join('') : '<div class="lx-empty">مفيش أرقام معاك لسه — كلّم مدير المبيعات</div>';
    });
  }

  function loadResearcher() {
    body(top('الأرقام اللي جبتها', 'شاشة الباحث', true) + '<div class="lx-wrap"><div id="lx-res"><div class="lx-empty">بيحمّل…</div></div></div>');
    db().rpc('leads_home').then(function (r) {
      var box = el('lx-res'); if (!box) return;
      if (r.error) return box.innerHTML = err(r.error);
      var h = r.data, t = h.totals || {}, ps = (h.people || []).filter(function (p) { return p.assigned > 0; });
      box.innerHTML = '<div class="lx-strip"><div><b>' + ar(t.total) + '</b><span>جبتها</span></div>'
        + '<div><b class="gold">' + ar(t.assigned) + '</b><span>اتوزعت</span></div>'
        + '<div><b>' + ar(t.unassigned) + '</b><span>لسه في الخزنة</span></div>'
        + '<div><b class="green">' + ar(t.contacted) + '</b><span>اتبعت واتساب</span></div></div>'
        + '<div class="lx-sec"><b>مين خد الأرقام</b><span>' + ps.length + ' شخص</span></div>'
        + ps.map(function (p) {
            return '<div class="lx-card"><div class="lx-ic">' + esc((p.name || '؟').slice(0, 1)) + '</div>'
              + '<div class="lx-b"><b>' + esc(p.name) + '</b><span>اتبعت ' + ar(p.sent) + ' · رد ' + ar(p.replied) + '</span></div>'
              + '<div class="lx-num">' + ar(p.assigned) + '</div></div>';
          }).join('');
    });
  }

  function doAct(kind, id) {
    var row = (window.__lxRows || {})[id] || {};
    if (kind === 'msg') { if (row.wa_message) { try { navigator.clipboard.writeText(row.wa_message); } catch (e) {} toast('الرسالة اتنسخت'); } else toast('مفيش رسالة جاهزة'); return; }
    var body = null, due = null, k = 'other';
    if (kind === 'note') { body = window.prompt('الملاحظة؟'); if (!body) return; k = 'note'; }
    else if (kind === 'meet') { body = window.prompt('الميتنج امتى؟ (نص حر)'); if (!body) return; k = 'meeting'; }
    else if (kind === 'snooze') {
      var pick = window.prompt('تأجيل لكام يوم؟ 1) بكرة 2) ٣ أيام 3) الأسبوع الجاي', '1');
      if (!pick) return;
      var days = pick === '1' ? 1 : pick === '2' ? 3 : 7;
      due = new Date(Date.now() + days * 86400000).toISOString();
      k = 'snooze'; body = 'تأجيل ' + days + ' يوم';
    }
    else if (kind === 'transfer') {
      var to = window.prompt('تحويل لمين؟ (id الموظف)'); if (!to) return;
      db().rpc('lead_transfer', { p_lead_ids: [id], p_to: to }).then(function (r) {
        if (r.error) return toast(arErr(r.error, 'مش اتحول'));
        toast('اتحول'); go(CUR);
      });
      return;
    }
    else if (kind === 'archive') { k = 'archive'; body = 'أرشيف'; }
    db().rpc('lead_event', { p_lead_id: id, p_kind: k, p_body: body, p_person: null, p_due: due, p_source: 'app', p_meta: {} }).then(function (r) {
      if (r.error) return toast(arErr(r.error, 'مش اتحفظ'));
      toast('اتسجل'); loadLog(id);
    });
  }
  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:96px;left:50%;transform:translateX(-50%);background:#16202e;color:#fff;padding:10px 16px;border-radius:11px;font-size:12.5px;font-weight:700;z-index:2143;direction:rtl';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }

  /* عدّاد التحديد + «تحديد الكل» — واحد لكل الشاشات اللي فيها تعليم */
  function pickCount() { return Object.keys(SEL).filter(function (k) { return SEL[k]; }).length; }
  function paintPickBar() {
    var bar = el('lx-bar'); if (!bar) return;
    var n = pickCount();
    var visible = (NUMS.rows || []).length;
    bar.style.display = n ? 'flex' : 'none';
    if (n && !ASSIGN_CHECKED && !ASSIGN_BUSY) primeAssignAccess();
    var canAssign = ASSIGN_SCOPE === 'all' || ASSIGN_SCOPE === 'team';
    bar.innerHTML = '<b>' + n + ' رقم محدد</b>'
      + '<button data-pickall="1" type="button">' + (n >= visible && visible ? 'إلغاء الكل' : 'تحديد الكل') + '</button>'
      + (canAssign ? '<button data-assign="1" type="button"' + (ASSIGN_BUSY ? ' disabled' : '') + '>' + (ASSIGN_BUSY ? 'بيحمّل…' : 'تعيين') + '</button>' : '');
  }
  function pickAll() {
    var rows = NUMS.rows || [];
    var all = rows.length && rows.every(function (r) { return SEL[r.id]; });
    SEL = {};
    if (!all) rows.forEach(function (r) { SEL[r.id] = true; });
    paintNums();
    paintPickBar();
  }
  /* الصلاحية من scope الخاص بالمستخدم في السيرفر فقط؛ لا أسماء أو أدوار محلية. */
  function assignableScope(data) {
    var scope = data && data.me && data.me.scope;
    return scope === 'all' || scope === 'team' ? scope : null;
  }
  function primeAssignAccess() {
    ASSIGN_BUSY = true; ASSIGN_CHECKED = true;
    db().rpc('lead_assignables').then(function (r) {
      ASSIGN_BUSY = false;
      var msg = r && r.error ? String(r.error.message || r.error.code || r.error) : '';
      if (msg.indexOf('no_leads_assign') >= 0) {
        ASSIGN_DENIED = true; ASSIGN_SCOPE = null; paintPickBar(); return;
      }
      if (r && r.error) { ASSIGN_SCOPE = null; paintPickBar(); return toast('مش قادر أتحقق من صلاحية التعيين'); }
      var data = r && r.data || {};
      ASSIGN_SCOPE = assignableScope(data);
      ASSIGN_DENIED = !ASSIGN_SCOPE;
      paintPickBar();
    }, function () {
      ASSIGN_BUSY = false; ASSIGN_SCOPE = null; paintPickBar(); toast('مش قادر أتحقق من صلاحية التعيين');
    });
  }
  function assignSel() {
    var ids = Object.keys(SEL).filter(function (k) { return SEL[k]; });
    if (!ids.length) return toast('اختار رقم الأول');
    if (ASSIGN_BUSY || ASSIGN_DENIED || (ASSIGN_SCOPE !== 'all' && ASSIGN_SCOPE !== 'team')) return;
    ASSIGN_BUSY = true; paintPickBar();
    db().rpc('lead_assignables').then(function (r) {
      ASSIGN_BUSY = false;
      var msg = r && r.error ? String(r.error.message || r.error.code || r.error) : '';
      if (msg.indexOf('no_leads_assign') >= 0) {
        ASSIGN_DENIED = true; ASSIGN_SCOPE = null; paintPickBar(); return;
      }
      if (r && r.error) { paintPickBar(); return toast(arErr(r.error, 'مش قادر أجيب الموظفين المسموح لهم')); }
      var data = r && r.data || {};
      ASSIGN_SCOPE = assignableScope(data);
      ASSIGN_DENIED = !ASSIGN_SCOPE;
      paintPickBar();
      if (ASSIGN_DENIED) return;
      var targets = (data.targets || []).map(function (x) {
        return { id: x.person_id, name: x.name, role: roleAr(x.role_key), assigned: x.assigned };
      }).filter(function (x) { return x.id; });
      pickSheet('تعيين ' + ids.length + ' رقم لمين؟', targets, data.unassigned, function (pid) {
        db().rpc('lead_transfer', { p_lead_ids: ids, p_to: pid }).then(function (rr) {
          if (rr.error) return toast(arErr(rr.error, 'مش اتعيّن'));
          SEL = {}; toast('اتعيّن ' + rr.data + ' رقم'); loadNums(false);
        });
      });
    }, function () { ASSIGN_BUSY = false; paintPickBar(); toast('مش قادر أجيب الموظفين المسموح لهم'); });
  }
  /* شيت داكن بلون المكتب، يعرض فقط أهداف التعيين التي أجازها السيرفر. */
  function pickSheet(title, list, unassigned, done) {
    var old = el('lx-picksheet'); if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'lx-picksheet';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(3,8,14,.76);z-index:9997;display:flex;align-items:flex-end;direction:rtl';
    var cards = list.length ? list.map(function (p) {
      return '<button type="button" data-to="' + esc(p.id) + '" style="display:flex;align-items:center;gap:12px;width:100%;text-align:right;background:#192d43;border:1px solid rgba(217,169,78,.25);border-radius:14px;padding:13px 14px;margin:8px 0;color:#eef3f9;font:inherit;cursor:pointer">'
        + '<span style="width:38px;height:38px;flex:0 0 38px;border-radius:50%;display:grid;place-items:center;background:rgba(217,169,78,.16);color:#e6b64c;font-weight:900;font-size:16px">' + esc(String(p.name || '?').slice(0, 1)) + '</span>'
        + '<span style="display:block;flex:1;min-width:0"><b style="display:block;font-size:14px">' + esc(p.name || '') + '</b><small style="display:block;color:#9fb0c4;font-size:11px;margin-top:3px">' + esc(p.role || '') + '</small></span>'
        + '<span style="flex:0 0 auto;text-align:center;color:#e6b64c;font-weight:900;font-size:16px">' + num(p.assigned) + '<small style="display:block;color:#9fb0c4;font-size:10px;font-weight:700">رقم حالي</small></span></button>';
    }).join('') : '<div style="padding:22px 10px;text-align:center;color:#b9c6d5;font-size:13px">مفيش موظفين متاحين للتعيين دلوقتي</div>';
    box.innerHTML = '<div style="width:100%;max-height:80vh;overflow:auto;overscroll-behavior:contain;background:#101e2d;border:1px solid rgba(217,169,78,.3);border-bottom:0;border-radius:20px 20px 0 0;padding:14px 14px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -16px 44px rgba(0,0,0,.48);color:#f2f5f8">'
      + '<div style="width:38px;height:4px;background:#516175;border-radius:9px;margin:0 auto 13px"></div>'
      + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><b style="flex:1;font-size:14px;color:#f2f5f8">' + esc(title) + '</b>'
      + '<button type="button" data-x="1" style="background:#22364b;border:1px solid #3c5067;border-radius:10px;padding:8px 13px;font:inherit;font-size:12px;font-weight:800;color:#eef3f9">إلغاء</button></div>'
      + '<div style="display:flex;align-items:center;justify-content:space-between;background:rgba(217,169,78,.11);border:1px solid rgba(217,169,78,.28);border-radius:12px;padding:10px 12px;margin-bottom:12px"><span style="font-size:12px;color:#d5deea">في الخزنة بدون تعيين</span><b style="color:#e6b64c;font-size:16px">' + num(unassigned) + '</b></div>'
      + '<div style="font-size:11px;color:#92a6bd;font-weight:700;margin:4px 2px 6px">اختار موظفًا</div>' + cards + '</div>';
    box.addEventListener('click', function (ev) {
      if (ev.target === box || (ev.target.closest && ev.target.closest('[data-x]'))) { box.remove(); return; }
      var b = ev.target.closest && ev.target.closest('[data-to]');
      if (b) { var pid = b.getAttribute('data-to'); box.remove(); done(pid); }
    });
    document.body.appendChild(box);
  }

  /* ===== السجل قبل واتساب، مش بعده =====
     كان بيفتح wa.me الأول وبعدين يكتب. على الموبايل فتح واتساب بياخد التاب، والطلب بيتلغي — فالرسالة
     بتتبعت ومفيش صف بيتكتب. دلوقتي: ننتظر الكتابة، وبعدها نفتح. ولو الكتابة فشلت بنفتح برضه ونقول للمستخدم. */
  function openWa(id, phone) {
    var p = String(phone || '').replace(/[^0-9]/g, '');
    if (p.indexOf('0') === 0) p = '20' + p.slice(1);
    var url = 'https://wa.me/' + p;
    var go = function () { try { window.open(url, '_blank'); } catch (e) { location.href = url; } };
    db().rpc('lead_wa_sent', { p_lead_id: id, p_body: null, p_angle: null, p_source: 'manual' }).then(function (r) {
      if (r && r.error) toast('فاتح واتساب — بس الإرسال مش اتسجل');
      else toast('اتسجل إرسال');
      go();
    }, function () { toast('فاتح واتساب — بس الإرسال مش اتسجل'); go(); });
  }
  function reply(id) {
    var opts = ['رد — مهتم', 'رد — مش مهتم', 'مفيش رد', 'متابعة بكرة'];
    var pick = window.prompt('الرد؟\n1) مهتم\n2) مش مهتم\n3) مفيش رد\n4) متابعة بكرة', '1');
    if (!pick) return;
    var i = parseInt(pick, 10);
    var outcome = i === 1 ? 'مهتم' : i === 2 ? 'مش مهتم' : i === 3 ? 'مفيش رد' : null;
    var nf = i === 4 ? new Date(Date.now() + 86400000).toISOString().slice(0, 10) : null;
    db().rpc('lead_set_status', { p_lead_id: id, p_status: null, p_outcome: outcome, p_note: opts[i - 1] || null, p_next_follow_up: nf }).then(function (r) {
      if (r.error) return toast(arErr(r.error, 'مش اتحفظ'));
      toast('اتسجل'); loadMine();
    });
  }

  /* زرار الباك بتاع الأندرويد */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target;
    if (!t || !t.closest) return;
    var lr = t.closest('[data-lead][role="button"]');
    if (lr && el('ldx')) { e.preventDefault(); go('lead', lr.getAttribute('data-lead')); }
  });
  window.addEventListener('popstate', function () {
    try { if (document.getElementById('ldx')) { back(); } } catch (e) {}
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var root = el('ldx');
    if (!root) return;
    if (t.closest('[data-retry]')) { e.preventDefault(); return loadHome(); }
    if (t.closest('[data-close]')) { e.preventDefault(); return close(); }
    if (t.closest('[data-back]')) { e.preventDefault(); return back(); }
    /* صف في قايمة «كل الأرقام» يفتح كارت الليد — كان مالوش handler خالص */
    var lr = t.closest('#lx-nrows .lx-row[data-lead]') || t.closest('#lx-acts .lx-act[data-lead]');
    /* ===== الكارت القديم كان بيفتح فوق الجديد =====
       الباندل عنده handler عام على document بيمسك أي عنصر فيه `data-lead` ويفتح `#leadsheet` القديم
       (سطر 29996). الاتنين على نفس المستوى، فالـ`return` بتاعي مكانش بيمنع التاني. الحل الصح:
       stopImmediatePropagation عشان الحدث يقف عندي ويوصلش للباندل. */
    if (lr && !t.closest('[data-tel],[data-wa],[data-act],[data-sent]')) {
      e.preventDefault();
      try { e.stopImmediatePropagation(); } catch (x) {}
      return go('lead', lr.getAttribute('data-lead'));
    }
    var g = t.closest('[data-go]');
    if (g && root.contains(g)) { e.preventDefault(); return go(g.getAttribute('data-go')); }
    var tm = t.closest('[data-team]');
    if (tm && root.contains(tm)) { e.preventDefault(); return go('team', tm.getAttribute('data-team')); }
    var pp = t.closest('[data-person]');
    if (pp && root.contains(pp)) { e.preventDefault(); return go('person', pp.getAttribute('data-person')); }
    /* `data-pickrow` مش `data-pick`: الاسم القديم مستخدم في مكوّن تاني جوه المكتب (كاميرا/مكتبة/ملفات)،
       والصف بتاعي كان بياخد أول تلاتة منهم. اسم خاص بالصفوف مايتلخبطش مع حاجة. */
    var pk = t.closest('[data-pickrow]') || t.closest('[data-pick]');
    if (pk) {
      e.preventDefault();
      var id = pk.getAttribute('data-pickrow') || pk.getAttribute('data-pick');
      SEL[id] = !SEL[id];
      pk.classList.toggle('on', !!SEL[id]);
      var row = (pk.closest && pk.closest('.lx-crow')) || pk.parentNode;
      if (row && row.classList) row.classList.toggle('sel', !!SEL[id]);
      paintPickBar();
      return;
    }
    if (t.closest('[data-pickall]')) { e.preventDefault(); return pickAll(); }
    if (t.closest('[data-assign]')) { e.preventDefault(); return assignSel(); }
    var ap = t.closest('[data-approve]');
    if (ap) {
      e.preventDefault();
      var aid = ap.getAttribute('data-approve');
      db().from('leads').update({ wa_state: 'ready' }).eq('id', aid).then(function (r) {
        if (r && r.error) return toast(arErr(r.error, 'مش اتحفظ'));
        toast('اتوافق عليه'); go('drafts');
      });
      return;
    }
    var rj = t.closest('[data-reject]');
    if (rj) {
      e.preventDefault();
      var rid = rj.getAttribute('data-reject');
      db().from('leads').update({ wa_state: 'مرفوض' }).eq('id', rid).then(function (r) {
        if (r && r.error) return toast(arErr(r.error, 'مش اتحفظ'));
        toast('اترفض'); go('drafts');
      });
      return;
    }
    var sn = t.closest('[data-sent]');
    if (sn) {
      e.preventDefault();
      var sid = sn.getAttribute('data-sent');
      db().rpc('lead_wa_sent', { p_lead_id: sid, p_body: null, p_angle: null, p_source: 'manual' }).then(function (r) {
        if (r && r.error) return toast(arErr(r.error, 'مش اتسجل'));
        toast('اتسجل إرسال يدوي'); go(CUR);
      }, function () { toast('مش اتسجل'); });
      return;
    }
    var tl = t.closest('[data-tel]');
    if (tl) { e.preventDefault(); var ph = String(tl.getAttribute('data-tel') || '').replace(/[^0-9+]/g, ''); location.href = 'tel:' + ph; return; }
    var historyLink = t.closest('[data-history]');
    if (historyLink) {
      e.preventDefault();
      var hid = historyLink.getAttribute('data-history');
      OPEN_TAB[hid] = 'log';
      if (CUR === 'lead' && ARG === hid) paintLead(hid, (window.__lxRows || {})[hid] || {});
      else go('lead', hid);
      return;
    }
    var op = t.closest('[data-open]');
    if (op) { e.preventDefault(); return go('lead', op.getAttribute('data-open')); }
    if (op && !t.closest('[data-tel]') && !t.closest('[data-wa]') && !t.closest('[data-act]')) {
      var oid = op.getAttribute('data-open');
      OPEN_TAB[oid] = OPEN_TAB[oid] ? '' : (OPEN_TAB[oid] || 'ov');
      var crd = op.closest('.lc');
      var row = (window.__lxRows || {})[oid] || {};
      if (crd) { var wrap = document.createElement('div'); wrap.innerHTML = cardHTML(row); crd.replaceWith(wrap.firstChild); }
      return;
    }
    var tb = t.closest('[data-tab]');
    if (tb) {
      var lid = tb.getAttribute('data-lead');
      OPEN_TAB[lid] = tb.getAttribute('data-tab');
      var card = tb.closest('.lc');
      if (card) {
        var btns = card.querySelectorAll('[data-tab]');
        for (var i = 0; i < btns.length; i++) btns[i].className = (btns[i].getAttribute('data-tab') === OPEN_TAB[lid] ? 'on' : '');
        var pane = card.querySelector('.lc-pane');
        var row = (window.__lxRows || {})[lid] || {};
        if (pane) pane.innerHTML = paneHTML(row, OPEN_TAB[lid]);
        if (OPEN_TAB[lid] === 'log') loadLog(lid);
      }
      return;
    }
    var ac = t.closest('[data-act]');
    if (ac) { e.preventDefault(); return doAct(ac.getAttribute('data-act'), ac.getAttribute('data-lead')); }
    var wa = t.closest('[data-wa]');
    if (wa) { e.preventDefault(); return openWa(wa.getAttribute('data-wa'), wa.getAttribute('data-phone')); }
    var rp = t.closest('[data-reply]');
    if (rp) { e.preventDefault(); return reply(rp.getAttribute('data-reply')); }
  }, true);

  /* زر الناف بار بتاع الليدز يفتح الشاشة الجديدة بدل القديمة */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (BYPASS) return;
    /* ===== الشريط واحد، والتنقل حقيقي =====
       الشريط اللي تحت هو شريط التطبيق نفسه (z أعلى من صفحة الليدز عشان يفضل ظاهر).
       الدوسة عليه كانت بتوصل للشريط فيلوّن الأيقونة، بس صفحة الليدز كانت تفضل مغطية الشاشة —
       يعني «شكل تنقل» مش تنقل. القاعدة دلوقتي: أي دوسة على أي زر في الشريط وهي صفحة الليدز مفتوحة
       تقفل الصفحة الأول، وبعدها تسيب التطبيق ينفّذ تنقله الحقيقي. زر الليدز بس هو اللي بيفتحها. */
    var nav = t.closest('[data-nav]') || t.closest('[data-menu]');
    if (nav) {
      var which = nav.getAttribute('data-nav') || nav.getAttribute('data-menu');
      if (which === 'leads') { e.preventDefault(); e.stopPropagation(); return open(); }
      if (el('ldx')) { close(); }
      return;
    }
  }, true);

  /* ===== التحميل المسبق =====
     أول ما التطبيق يقوم، بنجيب شاشة الليدز في الخلفية مرة واحدة. فلما محمد يدوس على الليدز، الرد
     بيبقى جاهز في الذاكرة — الشاشة بتفتح فورًا وبتتحدّث في الخلفية. طلب واحد في الخلفية أرخص من
     ثانيتين انتظار قدام عينه. */
  /* الوضع الخفيف: مفيش تحميل مسبق — الطلب بيتبعت لما هو يفتح الشاشة بس */
  if (window.__MJ_LEAN === false) setTimeout(function () { try { prefetchScreen(); } catch (e) {} }, 4000);
  if (window.__MJ_LEAN === false) try { document.addEventListener('majaal:late', function () { try { prefetchScreen(); } catch (e) {} }); } catch (e) {}

  /* ===== كارت واحد لكل المداخل =====
     الباندل عنده كارت ليد تاني (`#leadsheet`) وماسك أي عنصر فيه `data-lead`. دلوقتي أي دوسة على أي
     كارت ليد — من الشريط أو من «الكل» أو من الفريق — بتيجي هنا: نفس الكارت، نفس الهاندلر. */
  function openLead(id) {
    try { if (!el('ldx')) open(); } catch (e) {}
    go('lead', id);
  }
  function openPerson(pid) {
    try { if (!el('ldx')) open(); } catch (e) {}
    go('person', pid);
  }
  window.MJ_LEADS = { open: open, close: close, go: go, back: back, reload: loadHome, openLead: openLead, openPerson: openPerson };
})();

