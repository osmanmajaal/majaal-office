/* Majaal office v5 — the screens.
   Self-contained: it renders into its own #v5 root, reads V5.* for every number,
   and touches nothing else on the page. The office canvas stays mounted behind it. */
(function (root) {
  'use strict';
  const U = root.V5.util;
  /* ===== A PREVIEW IS A SECOND, SMALLER OBJECT — AND MOST FILES DO NOT HAVE ONE YET =====
     The library draws a 96 px card and was pulling the full design to do it. Every new upload now writes a
     sibling preview, and the card asks for it first. An older file has none, so a refused signed URL is
     remembered for this session and never asked for again: one probe per path, not one per repaint. */
  const THUMB_MISS = Object.create(null);

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = n => (Number(n) || 0).toLocaleString('en-US');
  const money = n => num(Math.round(Number(n) || 0)) + ' جنيه';
  const acct = (c, id) => ((c.accounts.find(a => a.id === id) || {}).name || id || '');

  const T = {
    scene:  { t: '', sub: '', scene: true },
    today:  { t: 'النهاردة', sub: '' },
    deliv:  { t: 'التسليمات', sub: '' },
    late:   { t: 'المتأخرات', sub: '' },
    depts:  { t: 'المكاتب', sub: 'كل قسم ومعه أرقامه' },
    report: { t: 'تقرير', sub: '' },
    post:   { t: 'عنصر', sub: '' },
    reports:{ t: 'التقارير', sub: 'إيه اللي بيشتغل وإيه اللي محتاج بيانات' },
    chats:{ t: 'المحادثات', sub: '' },
    library:{ t: 'المكتبة', sub: 'كل اللي اتعمل لكل براند — اتعمد، اترفض، أو مستني كلمة' },
    results:{ t: 'نتائج العملاء', sub: 'إيه اللي اتعمل الشهر ده، وإيه اللي لسه — من الشغل نفسه' },
    managers:{ t: 'المديرين', sub: '' }
  };

  /* ---------- pieces ---------- */
  function ladderHTML(lad) {
    const s = lad.step;
    return '<div class="v5-ladder">' + lad.steps.map((st, i) => {
      const cls = !st.has ? 'nodata' : i < s ? 'done' : i === s ? 'now' : 'todo';
      return '<div class="step ' + cls + '" title="' + esc(st.from) + '">' +
        '<span class="dot">' + (!st.has ? '·' : i < s ? '✓' : '') + '</span>' +
        '<span class="lb">' + esc(st.l) + '</span></div>';
    }).join('') + '</div>';
  }
  function pill(state) { return '<span class="v5-pill ' + state.c + '">' + esc(state.l) + '</span>'; }
  function gapCard(title, body) {
    return '<div class="v5-gap"><span class="ic">!</span><div class="tx"><b>' + esc(title) + '</b><br>' + body + '</div></div>';
  }

  /* ---------- screen: today ---------- */
  /* ===== الساعة في الهيدر =====
     «الجمعة 18/12 · ٢:١٩ م» — Cairo time whatever the phone's clock is set to, and the minute is re-read by a
     single interval that starts once and writes into whatever the current header element is. */
  function clockTime(){
    try {
      const now = new Date();
      let hh = Number(now.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Cairo' }));
      const mm = now.toLocaleString('en-GB', { minute: '2-digit', timeZone: 'Africa/Cairo' });
      const mer = hh >= 12 ? 'م' : 'ص';
      let h12 = hh % 12; if (h12 === 0) h12 = 12;
      const ar = function(x){ return String(x).replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); };
      return ar(h12) + ':' + ar(mm) + ' ' + mer;
    } catch(e){ return ''; }
  }
  function clockText(){
    try {
      const now = new Date();
      const wd = now.toLocaleDateString('ar-EG', { weekday: 'long', timeZone: 'Africa/Cairo' });
      const dm = now.toLocaleDateString('ar-EG-u-nu-latn', { day: '2-digit', month: '2-digit', timeZone: 'Africa/Cairo' });
      let hh = Number(now.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Cairo' }));
      const mm = now.toLocaleString('en-GB', { minute: '2-digit', timeZone: 'Africa/Cairo' });
      const mer = hh >= 12 ? 'م' : 'ص';
      let h12 = hh % 12; if (h12 === 0) h12 = 12;
      const ar = function(x){ return String(x).replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); };
      return wd + ' ' + dm + ' · ' + ar(h12) + ':' + ar(mm) + ' ' + mer;
    } catch(e){ return ''; }
  }
  function clockTick(){
    try {
      const el = document.getElementById('v5-clock');
      if (!el) return;
      el.textContent = el.classList.contains('solo') ? clockText() : ('· ' + clockTime());
    } catch(e){}
  }
  if (!window.__v5ClockTimer){
    window.__v5ClockTimer = setInterval(clockTick, 60000);
  }
  function scrToday(c, h) {
    const p = h.posts, w = h.waiting, l = h.late;
    let out = '';
    const ready = EXT.chatsReady ? !!EXT.chatsReady() : true;
    const n = function(v){ return ready ? v : '—'; };
    const f = function(v){ return ready ? v : 'بيقرأ…'; };

    out += '<div class="v5-kpis">' +
      /* «عناصر خطة النهاردة» كان بيلف على تلات سطور في خلية واحدة؛ «عناصر الخطة» بيقعد في سطرين زي اللي جنبه.
         و«تمام النهاردة» كان تحته «—» لما مفيش خطة، وده بيتقري كرقم ناقص مش كجملة. */
      kpi('عناصر الخطة', n(p.today), f(p.total ? 'من ' + p.total + ' في الشهر' : 'مفيش خطة منشورة')) +
      kpi('تمام النهاردة', n(p.todayItems.filter(x => U.cardReady(x)).length), f(p.today ? 'من ' + p.today + ' عنصر' : 'مفيش عناصر النهاردة')) +
      kpi('مستني منك', n(w.count), f(w.scope)) +
      /* «متأخر» is gone from the daily figures: it counted work that is not finished, and a number about rows he
         cannot open is not a number he can act on. What is late and unfinished is listed in «ناقص», by name. */
      kpi('ناقص', n(h.home.missingN || 0), f(h.home.missingN ? 'في قسم ناقص' : 'مفيش حاجة ناقصة')) +
      '</div>';

    /* today's plan */
    out += '<div class="v5-sec">خطة النهاردة<span class="ln"></span><span class="n">' + p.today + '</span></div>';
    if (!p.todayItems.length) {
      out += '<div class="v5-big-empty"><div class="ic">☾</div><div class="t">مفيش حاجة مخططة النهاردة</div>' +
        '<div class="s">الخطة بتتبني من عناصر الشهر المنشور. لو الشهر لسه مش منشور، مفيش حاجة تتحسب.</div></div>';
    } else {
      out += '<div class="v5-rows">' + p.todayItems.map(x => {
        const lad = root.V5.ladder(x, null);
        return '<button class="v5-row" data-go="post:' + esc(x.item_id) + '">' +
          '<span class="main"><span class="t">' + esc(x.title || 'بدون عنوان') + '</span>' +
          '<span class="s">' + esc(root.V5.POST_TYPES[x.item_type] || x.item_type || '') +
          ' · ' + esc(acct(c, x.client_id)) + (U.cardReady(x) ? '' : ' · ناقص: ' + esc(U.cardMissing(x).join(' و '))) + '</span>' +
          (U.cardReady(x) ? '<span class="v5-pill ok">تمام</span>' : '<span class="v5-pill warn">ناقص</span>') +
          '</span></button>';
      }).join('') + '</div>';
    }

    /* waiting on him */
    out += '<div class="v5-sec">مستني منك<span class="ln"></span><span class="n">' + w.count + '</span></div>';
    if (!w.count) {
      out += '<div class="v5-card"><h3>مفيش حد مستني</h3><div class="why">آخر رسالة في كل محادثة منك، يعني مفيش سؤال واقف عليك.</div></div>';
    } else {
      /* ONE SENTENCE, NOT THREE FRAGMENTS. It used to read «أقدم واحد طارق، مستني من 18 ساعات. أسئلة
         التطبيق بس: واتساب مش داخل في الرقم ده لسه.» — a colon welded onto a scope label, which reads
         like an internal note rather than something written for him. The scope is now a clause and the
         limitation is its own sentence, in the same voice as the rest of the card. */
      out += '<div class="v5-card gold"><h3>' + w.count + ' ' + (w.count === 1 ? 'سؤال' : 'أسئلة') + ' مستنياك</h3>' +
        '<div class="why">أقدم واحد ' + esc(w.oldest.name) + '، مستني من ' + esc(U.ago(w.oldest.minutes)) + '. ' +
        'الرقم ده بيحسب ' + esc(w.scope) + ' — واتساب لسه مش داخل فيه.</div>' +
        '<div class="v5-seats" style="margin-top:10px">' + w.list.slice(0, 3).map(x =>
          seatHTML(x.personId, avatarHTML({ id: x.personId, name: x.name }) +
          '<span class="nm"><b>' + esc(x.name) + '</b>' + aiTag(x.personId) + '<span>' + esc(x.text) + '</span></span>' +
          '<span class="st">' + esc(U.ago(x.minutes)) + '</span>' +
          '<span class="go" aria-hidden="true"></span>')).join('') +
        '</div></div>';
    }

    /* what needs him, with the way in */
    out += '<div class="v5-sec">تفتح إيه<span class="ln"></span></div>';
    out += '<div class="v5-rows">' +
      row(p.short ? p.short + ' عنصر ناقص في ' + U.fmtMonth(p.month) : 'كل عناصر الشهر تمام',
          p.worst ? 'متأخر: ' + p.worst.label + ' ' + num(p.worst.total) : 'التوزيع متوازن',
          'report:posts', p.short ? 'warn' : 'ok', 'ناقص') +
      row('التسليمات', h.deliveries.weekReady + ' تمام من ' + h.deliveries.weekCards + ' الأسبوع ده', 'deliv', '', '') +
      row(l.trustworthy ? (l.lateCount + ' تاسك متأخر') : 'المتأخرات بيتسجل',
          l.trustworthy ? 'أقدم واحد ' + (l.lateTasks[0] ? l.lateTasks[0].days + ' يوم' : '—') : l.coverageLine,
          'late', l.lateCount ? 'bad' : 'grey', '') +
      '</div>';

    out += '<div class="v5-note">كل رقم هنا محسوب من صفوف موجودة. اللي مش موجود بيتكتب «بيتسجل» ومش بيتحسب صفر.</div>';
    return out;
  }
  function kpi(l, v, f) {
    const val = typeof v === 'number' ? num(v) : esc(v);
    return '<div class="v5-kpi"><div class="l">' + esc(l) + '</div><div class="v"' +
      (typeof v === 'number' ? '' : ' style="font-size:19px"') + '>' + val +
      '</div><div class="f">' + esc(f || '') + '</div></div>';
  }
  function row(t, s, go, cls, pillText, shotId) {
    /* the pill goes under the sub-line: the title is what he scans, and a pill beside it reads as part of the sentence */
    /* ===== THE DESIGN IS ON THE CARD, NOT BEHIND A TAP =====
       «مش لازم يدوس عشان يفتح الديزاين. الصورة نفسها جزء من الكارت». A 64px box carrying data-shot, which the
       same hydrate pass that fills the post screen fills here — one implementation of «show the design». */
    const thumb = shotId
      ? '<span class="v5-rowshot" data-shot="' + esc(shotId) + '"><span class="v5-rowshot-ph"></span></span>'
      : '';
    return '<button class="v5-row" data-go="' + esc(go) + '">' + thumb +
      '<span class="main"><span class="t">' + esc(t) + '</span>' +
      '<span class="s">' + esc(s) + '</span>' +
      (pillText ? '<span class="v5-pill ' + (cls || 'grey') + '">' + esc(pillText) + '</span>' : '') +
      '</span><span class="arw" aria-hidden="true"></span></button>';
  }

  /* ---------- screen: the library ----------
     THE SAME SHAPE AS THE CHAT AND THE LEADS SCREENS: a header of numbers, one row per piece, a state pill on
     the row, and the detail opens from the row. The data is the office's own library (lbAll: every brand, every
     delivered piece, every plan item), handed in by the app through window.__lbAll so the screen reads the
     same source the drawer did — not a second copy of the rules. */
  const LB_LABEL = { changes:'مطلوب تعديل', waiting:'مستني رأيك', rejected:'مرفوض', approved:'اتعتمد', wip:'لسه بيتعمل' };
  const LB_CLASS = { changes:'gold', waiting:'purple', rejected:'red', approved:'green', wip:'blue' };
  const LB_ORDER = ['waiting','changes','rejected','approved','wip'];
  /* WHICH CLIENT, THEN WHAT WAS DONE. The library opened on one flat list of every piece for every brand, so the
     question he actually asks — «إيه اللي عملناه لمجال؟» — had to be answered by scrolling past Zahra and Dream.
     The data was already per client (`lbAll().per`); only the screen flattened it. Now it opens on the clients,
     and a client opens on his own work. */
  let lbClient = '';
  /* which client's deliveries are open ('' = the client cards) */
  let dlvClient = '';
  /* ===== نتائج العملاء =====
     Not a CRM. A CRM tracks people who have not bought yet; these clients already have a plan, work and a history.
     So this screen has no fields and no typing: it reads the work that exists — what was delivered, what was
     published, what is still waiting — and writes one short sentence per client out of those numbers. Nothing
     here is stored twice and nothing is entered by hand. */
  function scrResults(c, h){
    let data = null;
    try { data = (typeof root.__lbAll === 'function') ? root.__lbAll() : null; } catch(e){ data = null; }
    const per = (data && data.per) || [];
    const month = new Date().toISOString().slice(0, 7);
    const cards = (h && h.cards) || [];
    if (!per.length){
      return '<div class="v5-big-empty"><div class="ic">▦</div><div class="t">مفيش نتائج لسه</div>' +
        '<div class="s">أول ما يتسلّم شغل لبراند، نتيجته بتظهر هنا.</div></div>';
    }
    const rows = per.map(function(x){
      const first = (x.entries || [])[0];
      const a = (first && first.a) || {};
      const list = x.entries || [];
      const done = list.filter(function(e){ return e.state === 'approved'; }).length;
      const waiting = list.filter(function(e){ return e.state === 'waiting' || e.state === 'changes'; }).length;
      const published = cards.filter(function(cd){
        return cd && String(cd.client_id || '') === String(a.id || '') && String(cd.publish_date || '').slice(0,7) === month && cd.published_at;
      }).length;
      const name = a.name || 'بدون اسم';
      /* the sentence is built from the counts, so it can never say something the rows do not say */
      let say;
      if (!done && !waiting) say = 'مفيش شغل مسجّل الشهر ده.';
      else if (!waiting) say = num(done) + ' شغل خلص واتعمد' + (published ? ' · ' + num(published) + ' اتنشر' : '') + '. مفيش حاجة مستنية.';
      else if (!done) say = num(waiting) + ' شغل لسه مستني قرار.';
      else say = num(done) + ' خلص' + (published ? ' و' + num(published) + ' اتنشر' : '') + ' · ' + num(waiting) + ' لسه مستني.';
      return { id: a.id || '', name: name, done: done, waiting: waiting, published: published, say: say };
    }).filter(function(r){ return r.id; }).sort(function(a, b){ return (b.done + b.waiting) - (a.done + a.waiting); });

    const totDone = rows.reduce(function(n, r){ return n + r.done; }, 0);
    const totWait = rows.reduce(function(n, r){ return n + r.waiting; }, 0);
    let g = '<div class="v5-kpis">' +
      kpi('خلص واتعمد', totDone, num(rows.length) + ' عميل') +
      kpi('مستني قرار', totWait, totWait ? 'محتاج كلمتك' : 'مفيش حاجة مستنية') +
      '</div>';
    const MON = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    g += '<div class="v5-sec">' + esc(MON[new Date().getMonth()]) + '<span class="ln"></span><span class="n">' + num(rows.length) + '</span></div>';
    g += '<div class="v5-rows">' + rows.map(function(r){
      return '<button class="v5-row" data-go="post:' + esc(r.id) + '"><span class="main">' +
        '<span class="t">' + esc(r.name) + '</span>' +
        '<span class="s">' + esc(r.say) + '</span>' +
        '</span><span class="arw" aria-hidden="true"></span></button>';
    }).join('') + '</div>';
    return g;
  }
  function scrLibrary(c, h) {
    let data = null;
    try { data = (typeof root.__lbAll === 'function') ? root.__lbAll() : null; } catch (e) { data = null; }
    if (!data){
      return '<div class="v5-big-empty"><div class="ic">▤</div><div class="t">المكتبة مش مظبوطة</div>' +
        '<div class="s">مفيش داتا وصلت. جرّب تاني بعد لحظة.</div></div>';
    }
    const all = [];
    (data.per || []).forEach(function (x) {
      (x.entries || []).forEach(function (en) { all.push(en); });
    });
    /* ONE NUMBER, ONE SOURCE. Every figure on this screen is counted from `all` — the same array the rows are
       drawn from — so «في المكتبة» cannot disagree with the list under it, and the state chips are a partition
       of that same array (every row has exactly one bucket, and a row with no state gets its own bucket). The
       drawer version carried three different totals on one screen: 72 in the head, 42 on «الكل», and 61 if you
       added the state chips. That cannot happen here by construction. */
    /* the client grid: one tile per brand, with what is inside it */
    if (!lbClient){
      const tiles = (data.per || []).map(function (x){
        const first = (x.entries || [])[0];
        const a = first && first.a;
        const list = x.entries || [];
        const waiting = list.filter(function(e){ return e.state === 'waiting' || e.state === 'changes'; }).length;
        return { id: (a && a.id) || '', name: (a && a.name) || 'بدون اسم', n: list.length, waiting: waiting,
                 logo: logoOf(a) };
      }).filter(function(t){ return t.id; });
      if (!tiles.length){
        return '<div class="v5-big-empty"><div class="ic">▤</div><div class="t">المكتبة فاضية</div>' +
          '<div class="s">مفيش حاجة اتسلّمت لبراند لسه. أول ما يتسلّم شغل، بيدخل هنا.</div></div>';
      }
      let g = '<div class="v5-sec">العملاء<span class="ln"></span><span class="n">' + num(tiles.length) + '</span></div>';
      /* A CLIENT IS A CARD, NOT A LINE OF DATA. The logo is the thing he recognises first, so it is the biggest
         thing on the card; the name and what is inside it sit beside it. */
      g += '<div class="v5-ccards">' + tiles.map(function(t){
        const logo = t.logo ? '<span class="v5-clogo" style="background-image:url(\'' + esc(t.logo) + '\')"></span>'
                            : '<span class="v5-clogo t">' + esc(String(t.name || '?').trim().charAt(0)) + '</span>';
        return '<button class="v5-ccard" data-lbclient="' + esc(t.id) + '">' + logo +
          '<span class="v5-cbody"><b>' + esc(t.name) + '</b>' +
          '<i>' + num(t.n) + ' شغل' + (t.waiting ? ' · ' + num(t.waiting) + ' مستني كلمتك' : '') + '</i></span></button>';
      }).join('') + '</div>';
      return g;
    }
    const mine = all.filter(function(e){ return e.a && e.a.id === lbClient; });
    all.length = 0; Array.prototype.push.apply(all, mine);
    const whoName = (mine[0] && mine[0].a && mine[0].a.name) || '';
    const n = k => all.filter(function (e) { return (e.state || '') === k; }).length;
    const brands = {};
    all.forEach(function (e) { const nm = (e.a && e.a.name) || ''; if (nm) brands[nm] = 1; });
    const brandN = Object.keys(brands).length;
    /* a breadcrumb is a quiet line under the page title, not a second heading fighting it */
    const backBar = '<button class="v5-crumb" data-lbclient="">‹ كل العملاء</button>' +
      (whoName ? '<div class="v5-sec">' + esc(whoName) + '<span class="ln"></span><span class="n">' + num(all.length) + ' شغل</span></div>' : '');
    const noState = all.filter(function (e) { return !e.state; }).length;
    /* A CARD THAT COUNTS ZERO DOES NOT DESCRIBE WORK. «مطلوب تعديل 0 — راجع للفريق» described a queue that is
       empty; the line under a zero says there is nothing there. */
    const sub = (v, text, zero) => v ? text : (zero || '');
    let out = backBar + '<div class="v5-kpis">' +
      kpi('في المكتبة', all.length, brandN + ' براند') +
      kpi('اتعمد', n('approved'), sub(n('approved'), 'قراره اتاخد', 'مفيش معتمد')) +
      kpi('مستني كلمتك', n('waiting'), sub(n('waiting'), 'محتاج رأيك', 'مفيش حاجة مستنياك')) +
      kpi('مطلوب تعديل', n('changes'), sub(n('changes'), 'راجع للفريق', 'مفيش حاجة راجعة')) +
      '</div>';
    /* the chips are a partition of the same rows: their sum is «الكل», always */
    const chips = [['', 'الكل', all.length]].concat(LB_ORDER.map(function (k) { return [k, LB_LABEL[k] || k, n(k)]; }));
    if (noState) chips.push(['none', 'بدون حالة', noState]);
    out += '<div class="v5-sec" style="gap:8px;flex-wrap:wrap">' + chips.filter(function (c) { return c[2] > 0 || c[0] === ''; })
      .map(function (c) { return '<span class="v5-pill ' + (LB_CLASS[c[0]] || 'grey') + '">' + esc(c[1]) + ' ' + num(c[2]) + '</span>'; }).join('') + '</div>';
    out += '<div class="v5-sec">كل اللي اتعمل<span class="ln"></span><span class="n">' + (all.length) + '</span></div>';
    if (!all.length){
      out += '<div class="v5-big-empty"><div class="ic">▤</div><div class="t">المكتبة فاضية</div>' +
        '<div class="s">مفيش حاجة اتسلّمت لبراند لسه. أول ما يتسلّم شغل، بيدخل هنا.</div></div>';
      return out;
    }
    const order = { waiting:0, changes:1, rejected:2, approved:3, wip:4 };
    all.sort(function (a, b) {
      const d = (order[a.state] == null ? 9 : order[a.state]) - (order[b.state] == null ? 9 : order[b.state]);
      if (d) return d;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    /* ===== A PAGE, NOT THE WHOLE LIBRARY =====
       The chip row above already counts every row, so the list under it does not have to build every row: seventy
       entries is a few thousand nodes in one innerHTML on a phone. Thirty at a time, then «وريهم كمان» with what
       is left — the counts above never change with the depth. */
    const _libPage = all.slice(0, v5Shown('library'));
    out += '<div class="v5-rows">' + _libPage.map(function (e) {
      const brand = (e.a && e.a.name) || '';
      const when = String(e.date || '').split('-').reverse().join('/');
      /* the versions are already grouped upstream; the row says how many times the piece was revised, so a post
         that went back and forth reads as one post with a history, not as several posts */
      const revs = (e.versions && e.versions.length > 1) ? ('اتعدّل ' + num(e.versions.length - 1) + ' ' + (e.versions.length === 2 ? 'مرة' : 'مرات')) : '';
      /* the client's own words, on the row they belong to — carried here from the delivery row, not re-typed */
      let fbLine = '';
      try {
        /* the row itself, or any delivery that makes up the piece (a plan item groups several files) */
        const bag = [e.row].concat(e.parts || []).filter(Boolean);
        let f = null;
        bag.forEach(function (r) {
          const cand = (r && (r.feedback || (r.data && r.data.feedback))) || null;
          if (cand && String((cand.text || cand) || '').trim()) f = cand;
        });
        const t = f ? String((f && f.text) || f || '').trim() : '';
        if (t) fbLine = 'فيدباك العميل: ' + t;
      } catch (err) {}
      const sub = [brand, e.label || '', when, revs, fbLine].filter(Boolean).join(' · ');
      return row(e.title || e.label || 'بدون عنوان', sub, 'post:' + (e.id || ''), LB_CLASS[e.state] || 'grey', LB_LABEL[e.state] || '');
    }).join('') + '</div>';
    out += v5MoreHTML('library', all.length - _libPage.length);
    return out;
  }

  /* ---------- screen: deliveries — a client first, then his own work ---------- */
  /* ===== A DELIVERY IS A ROW, AND ITS STATE IS THE ROW'S OWN COLUMN =====
     `deliveries.status` is the only place a delivery's state lives. «sent» is what «اتسلّم» means — the same
     definition the rest of the office uses — so nothing here re-invents a second flag. */
  const DLV_CLOSED = { rejected: 1, superseded: 1, archived: 1 };
  /* ===== A CLOSED ROW IS STILL A RECORD, NOT A DELIVERY =====
     «شاشة تسليمات زاهر بتقول ٠ اتسلم · ٢٠ لسه وفيهم صفوف archived وsuperseded… زاهر المفروض يبان ٧ مش ٢٠.» The
     list was built from every row in `deliveries`, so the superseded and archived ones were counted and drawn as
     if they were still owed. They stay in the database and they still count as «recorded» below — a plan item with
     an archived delivery must not come back as «مفيش تسليم مسجّل» — but they are not owed and not listed. */
  const DLV_HIDDEN = { superseded: 1, archived: 1 };
  const dlvHidden = d => !!DLV_HIDDEN[dlvSt(d)];
  const dlvSt = d => String((d && d.status) || '');
  const dlvSent = d => dlvSt(d) === 'sent';
  const dlvClosed = d => !!DLV_CLOSED[dlvSt(d)];
  const dlvDate = d => String((d && d.date) || '');
  const dlvCardOf = (c, d) => (c.cards || []).find(x => x.item_id === (d.taskId || d.id)) || null;
  const dlvLabel = { draft: 'مسودة', ready: 'جاهز', approved: 'معتمد', sent: 'اتسلّم', rejected: 'مرفوض',
                     superseded: 'متجاوَز', archived: 'مؤرشف' };

  /* one caption strip, used by the delivery row and by the post screen's copy button */
  function capStripHTML(card) {
    const id = esc(card.item_id);
    let caps = {};
    try { caps = root.V5.captionsOf(card) || {}; } catch (e) { caps = {}; }
    const keys = root.V5.PLATFORMS.map(p => p.k).filter(k => caps[k]);
    if (!keys.length) {
      const flatText = String(card.caption || '').trim();
      if (!flatText) return '<div class="v5-capstrip"><span class="v5-capmiss">مفيش كابشن للبوست ده</span></div>';
      return '<div class="v5-capstrip" data-capfor="' + id + '">' +
        '<div class="v5-capx clamp" data-p="flat">' + esc(flatText) + '</div>' +
        '<div class="v5-capacts">' +
        (flatText.length > 160 ? '<button class="v5-capmore" data-dlmore="' + id + '" data-p="flat">اقرأ المزيد</button>' : '') +
        '<button class="v5-capcopy" data-dlcopy="' + id + '" data-p="flat">انسخ الكابشن</button></div></div>';
    }
    const first = keys[0];
    let h = '<div class="v5-capstrip" data-capfor="' + id + '">';
    h += '<div class="v5-capseg">' + keys.map(k => {
      const pl = root.V5.PLATFORMS.find(z => z.k === k) || { l: k };
      return '<button class="v5-capseg-b' + (k === first ? ' on' : '') + '" data-dlcap="' + id +
        '" data-p="' + k + '">' + esc(pl.l) + '</button>';
    }).join('') + '</div>';
    keys.forEach(k => {
      h += '<div class="v5-capx clamp' + (k === first ? '' : ' hide') + '" data-p="' + k + '">' + esc(caps[k].text) + '</div>';
    });
    h += '<div class="v5-capacts">' +
      (String(caps[first].text).length > 160 ? '<button class="v5-capmore" data-dlmore="' + id + '" data-p="' + first + '">اقرأ المزيد</button>' : '') +
      '<button class="v5-capcopy" data-dlcopy="' + id + '" data-p="' + first + '">انسخ الكابشن</button></div>';
    h += '</div>';
    return h;
  }
  const dlBtnHTML = card => '<button class="v5-dl" data-v5dl="' + esc(card.item_id) + '" data-lbl="تحميل" ' +
    'aria-label="نزّل التصميم">تحميل</button>';

  /* ===== WHAT A CLIENT OWES: THREE BUCKETS, COUNTED FROM ROWS =====
     late  = not sent, not closed, and its date is before today
     sent  = status 'sent'
     rest  = everything else that is still open (no date, or a date in the future, or a closed row with its pill)
     A card in the plan with no delivery row behind it is listed too, as «مفيش تسليم مسجّل» — a scheduled post that
     nobody recorded is not invisible. */
  function dlvEntries(c, accId) {
    const allRows = (c.deliveries || []).filter(d => String(d.accountId || '') === String(accId));
    const rows = allRows.filter(d => !dlvHidden(d));
    const out = rows.map(d => ({ d: d, card: dlvCardOf(c, d), date: dlvDate(d), title: d.title || '', type: d.type || '' }));
    const seen = {};
    /* every row marks its item as recorded, including the closed ones: a closed delivery is history, not an
       absence, and re-listing its item as «مفيش تسليم مسجّل» is how the count came back to twenty */
    allRows.forEach(d => { seen[String(d.taskId || '')] = 1; seen[String(d.id || '')] = 1; });
    (c.cards || []).forEach(card => {
      if (String(card.client_id || '') !== String(accId)) return;
      if (seen[String(card.item_id || '')]) return;
      out.push({ d: null, card: card, date: String(card.publish_date || ''), title: card.title || '', type: card.item_type || '' });
    });
    const late = out.filter(x => x.d && !dlvSent(x.d) && !dlvClosed(x.d) && x.date && x.date < c.today);
    const sent = out.filter(x => x.d && dlvSent(x.d));
    const rest = out.filter(x => late.indexOf(x) < 0 && sent.indexOf(x) < 0);
    return { all: out, late: late, sent: sent, rest: rest };
  }
  function dlvClients(c) {
    const list = [];
    (c.accounts || []).forEach(a => { if (a && a.id) list.push({ id: a.id, name: a.name || a.id, a: a }); });
    (c.deliveries || []).forEach(d => {
      const id = String(d.accountId || '');
      if (id && !list.some(x => x.id === id)) list.push({ id: id, name: id, a: { id: id, name: id } });
    });
    return list.map(x => {
      const b = dlvEntries(c, x.id);
      const dates = b.sent.map(e => e.date).filter(Boolean).sort();
      return Object.assign({}, x, { n: b.all.length, late: b.late.length, sent: b.sent.length,
        rest: b.rest.length, last: dates.length ? dates[dates.length - 1] : '' });
    }).sort((a, b) => (b.late - a.late) || (b.n - a.n) || String(a.name).localeCompare(String(b.name)));
  }

  function scrDeliv(c, h) {
    /* THE COUNTER HE ASKS FOR EVERY DAY STAYS, AND IT STAYS FIRST. Everything under it is one card per client. */
    const d = h.deliveries;
    const flat = [];
    d.days.forEach(day => day.items.forEach(x => flat.push({ card: x.card, missing: x.missing || [], date: day.date, name: day.name })));
    const today = flat.filter(x => x.date === c.today);
    const missToday = today.filter(x => (x.missing || []).length);
    const tiles = dlvClients(c);
    const totalLate = tiles.reduce((n, t) => n + t.late, 0);

    let out = '<div class="v5-card gold">' +
      '<div style="font-size:11.5px;color:var(--mut)">ناقص النهاردة</div>' +
      '<div style="font-size:34px;font-weight:800;line-height:1.15">' + num(missToday.length) + '</div>' +
      '<div class="why">' + num(today.length - missToday.length) + ' من ' + num(today.length) + ' تمامين النهاردة · ' +
      num(d.weekReady) + ' من ' + num(d.weekCards) + ' في الأسبوع كله · ' +
      (totalLate ? '<b style="color:#f0857b">' + num(totalLate) + ' تسليم متأخر</b>' : 'مفيش تسليم متأخر') + '</div></div>';

    if (!tiles.length) {
      out += '<div class="v5-big-empty"><div class="ic">⇪</div><div class="t">مفيش عملاء</div>' +
        '<div class="s">أول ما يبقى فيه عميل، بيظهر هنا بكارت.</div></div>';
      return out;
    }
    out += '<div class="v5-sec">العملاء<span class="ln"></span><span class="n">' + num(tiles.length) + '</span></div>';
    out += '<div class="v5-ccards">' + tiles.map(t => {
      const logo = logoOf(t.a);
      const lg = logo ? '<span class="v5-clogo" style="background-image:url(\'' + esc(logo) + '\')"></span>'
                      : '<span class="v5-clogo t">' + esc(String(t.name || '?').trim().charAt(0)) + '</span>';
      const line = [num(t.n) + ' تسليم', t.sent ? num(t.sent) + ' اتسلّم' : '', t.rest ? num(t.rest) + ' لسه' : '']
        .filter(Boolean).join(' · ');
      return '<button class="v5-ccard" data-dlvc="' + esc(t.id) + '">' + lg +
        '<span class="v5-cbody"><b>' + esc(t.name) + '</b>' +
        '<i>' + esc(line) + '</i>' +
        (t.late ? '<i class="v5-clate">' + num(t.late) + ' متأخر</i>' : '') +
        '</span></button>';
    }).join('') + '</div>';
    out += '<div class="v5-note">دوس على العميل تشوف تسليماته لوحده: المتأخر، واللي اتسلّم، واللي لسه. ' +
      '«اتسلّم» بيتسجل على التسليم نفسه، وفيدباك العميل بيتحفظ معاه وبيظهر في مكتبة نفس العميل.</div>';
    return out;
  }

  function scrDelivClient(c, h, accId) {
    const acc = (c.accounts || []).find(a => String(a.id) === String(accId)) || { id: accId, name: accId };
    const b = dlvEntries(c, accId);
    const who = (e) => {
      const card = e.card;
      const miss = card ? (U.cardMissing ? U.cardMissing(card) : []) : [];
      const bits = [];
      if (e.date) bits.push(U.fmtDay(e.date));
      if (e.type) bits.push(String(e.type));
      if (miss && miss.length) bits.push('ناقص: ' + miss.join(' و '));
      return bits.filter(Boolean).join(' · ');
    };
    const pillOf = (e) => {
      if (!e.d) return '<span class="v5-pill grey">مفيش تسليم مسجّل</span>';
      const st = dlvSt(e.d);
      const cls = st === 'sent' ? 'ok' : (st === 'rejected' || st === 'superseded') ? 'bad' : 'warn';
      return '<span class="v5-pill ' + cls + '">' + esc(dlvLabel[st] || st || 'لسه') + '</span>';
    };
    /* ===== «اتسلّم» IS THE SAME AUTHORITY AS APPROVING A DELIVERY =====
       The button writes `status = 'sent'` — the column the send flow writes after an approval — so leaving it open
       would let anyone skip the approval that is limited to three people. It is the office's own answer to that
       question (`__canApproveDeliv`), not a second rule invented here. Where it is not allowed the control is not
       drawn at all: a disabled button invites a tap that can never work. */
    const canDlv = () => { try { return typeof root.__canApproveDeliv === 'function' ? !!root.__canApproveDeliv() : false; } catch (e) { return false; } };
    /* an open delivery gets the button; a sent one and a closed one do not — a control that can only repeat
       what already happened is a lie about what is left to do */
    const okBtn = (e) => (canDlv() && e.d && !dlvSent(e.d) && !dlvClosed(e.d))
      ? '<button class="v5-dlvb" data-dlvok="' + esc(e.d.id) + '">اتسلّم</button>' : '';
    const head = (e) => {
      const card = e.card;
      const title = String((card && card.title) || e.title || 'بدون عنوان');
      const go = card ? 'post:' + card.item_id : '';
      const r = row(title, who(e), go, e.d && dlvSent(e.d) ? 'ok' : (e.d ? 'warn' : 'grey'), '', card ? card.item_id : '');
      /* the actions live on one line under the row, in a fixed order: state, then what can be done.
         The download used to sit inside the row's flex line and pushed itself over the next title at 360. */
      return '<div class="v5-row2">' + r + '</div>' +
        '<div class="v5-dlvmeta">' + pillOf(e) + okBtn(e) + (card ? dlBtnHTML(card) : '') + '</div>' +
        (card ? capStripHTML(card) : '');
    };
    const fbBox = (e) => {
      if (!canDlv()) return '<div class="v5-fbwait">تسجيل التسليم والفيدباك للإدارة</div>';
      /* mapDeliv spreads the row's `data` onto the delivery object, so the feedback is at the top level of the
         row (and `row.data` is the raw shape only on a fresh server row). Both are read. */
      const dd = (e.d && (e.d.data || e.d)) || {};
      const fb = (e.d && e.d.feedback) || dd.feedback || null;
      const text = fb && typeof fb === 'object' ? String(fb.text || '') : String(fb || '');
      const when = fb && typeof fb === 'object' && fb.at ? ('آخر حفظ: ' + String(fb.at).slice(0, 10)) : '';
      return '<div class="v5-fb"><div class="v5-fbl">فيدباك العميل</div>' +
        '<textarea class="v5-fbt" rows="2" data-fbfor="' + esc(e.d ? e.d.id : '') + '" ' +
        'placeholder="اكتب كلام العميل هنا...">' + esc(text) + '</textarea>' +
        '<div class="v5-fbrow"><button class="v5-fbb" data-dlvfb="' + esc(e.d ? e.d.id : '') + '">حفظ الفيدباك</button>' +
        (when ? '<span class="v5-fbmeta">' + esc(when) + '</span>' : '') + '</div></div>';
    };

    const sec = (label, list, withFb) => {
      if (!list.length) return '';
      let o = '<div class="v5-sec">' + esc(label) + '<span class="ln"></span><span class="n">' + num(list.length) + '</span></div>';
      o += '<div class="v5-rows">' + list.map(e => head(e) + (withFb && e.d && dlvSent(e.d) ? fbBox(e) : '')).join('') + '</div>';
      return o;
    };

    let out = '<button class="v5-crumb" data-dlvc="">‹ كل العملاء</button>';
    out += '<div class="v5-kpis">' +
      kpi('متأخر', b.late.length, b.late.length ? 'فات ميعاده' : 'مفيش متأخر') +
      kpi('اتسلّم', b.sent.length, b.sent.length ? 'اتسجل على التسليم' : 'لسه مفيش') +
      kpi('لسه', b.rest.length, b.rest.length ? 'مستني' : 'مفيش حاجة مستنية') +
      '</div>';
    out += sec('متأخر', b.late, false);
    out += sec('لسه', b.rest, false);
    out += sec('اتسلّم', b.sent, true);
    if (!b.all.length) {
      out += '<div class="v5-big-empty"><div class="ic">⇪</div><div class="t">مفيش تسليمات للعميل ده</div>' +
        '<div class="s">' + esc(acc.name) + ' مالوش صفوف في التسليمات ولا عناصر في خطة الشهر.</div></div>';
    }
    return out;
  }

  /* ---------- screen: late ---------- */
  function scrLate(c, h) {
    const l = h.late;
    let out = '';
    if (!l.trustworthy) {
      out += '<div class="v5-big-empty"><div class="v5-mark">—</div><div class="t">الشغل المتأخر بيتسجل</div>' +
        '<div class="s">' + esc(l.coverageLine) + ' بس عندها ميعاد. أقل من نص الشغل عنده ميعاد، ' +
        'ورقم «صفر متأخر» هنا كان هيبقى كذب. التقرير بيشتغل لوحده أول ما الميعاد يتسجل على نص التاسكات.</div></div>';
      out += latePlanHTML(l);
      out += '<div class="v5-card"><h3>اللي بيتحسب إيه</h3><div class="why">' +
        'المتأخر = تاسك مفتوح و <b>tasks.due</b> قبل النهاردة. لو <b>due</b> فاضي، التاسك مش متأخر ومش في الميعاد، هو مش معروف. ' +
        'عشان كده الرقم بيتعرض مع تغطيته: <b>' + esc(l.coverageLine) + '</b>.</div></div>';
    } else {
      out += '<div class="v5-kpis">' +
        kpi('تاسكات متأخرة', l.lateCount, l.coverageLine) +
        kpi('فات ميعاد اعتمادها', l.latePlan.length, 'ميعاد الاعتماد = النشر ناقص ٤٨ ساعة') +
        kpi('أقدم تاسك', l.lateTasks.length ? l.lateTasks[0].days + ' يوم' : 0, '') +
        kpi('مفتوح', l.openCount, 'كل التاسكات') +
        '</div>';
      if (l.lateTasks.length) {
        out += '<div class="v5-sec">تاسكات<span class="ln"></span><span class="n">' + l.lateTasks.length + '</span></div>';
        out += '<div class="v5-rows">' + l.lateTasks.slice(0, 12).map(x => {
          const who = (c.people.find(p => p.id === x.t.person) || {}).name || '—';
          return '<div class="v5-row"><span class="main"><span class="t">' + esc(x.t.title) + '</span>' +
            '<span class="s">' + esc(who) + ' · ' + esc(root.V5.TASK_ST[x.t.status] || 'مفتوحة') +
            ' · كان ' + esc(U.fmtDay(x.t.due)) + '</span></span>' +
            '<span class="end"><b style="color:#f0857b">' + x.days + '</b><span style="font-size:10.5px;color:#6b7f99">يوم</span></span></div>';
        }).join('') + '</div>';
      }
      out += latePlanHTML(l);
    }
    out += '<div class="v5-note">التغطية بتتحسب في كل فتحة من <b>tasks.due</b>، مش رقم متحفوظ.</div>';
    return out;
  }

  function latePlanHTML(l) {
    if (!l.latePlan.length) return '';
    return '<div class="v5-sec">فات ميعاد اعتمادها<span class="ln"></span><span class="n">' + l.latePlan.length + '</span></div>' +
      '<div class="v5-rows">' + l.latePlan.slice(0, 10).map(x =>
        '<button class="v5-row" data-go="post:' + esc(x.card.item_id) + '"><span class="main">' +
        '<span class="t">' + esc(x.card.title) + '</span><span class="s">' +
        esc(root.V5.POST_TYPES[x.card.item_type] || '') + ' · ينشر ' + esc(U.fmtDay(x.card.publish_date)) +
        ' · فات ميعاد الاعتماد من ' + esc(x.span) + '</span></span>' +
        '<span class="end"><span class="v5-pill bad">فات</span></span></button>').join('') + '</div>';
  }

  /* ---------- screen: departments ---------- */
  function scrDepts(c, h) {
    return h.departments.map(d => {
      const mgr = (c.people.find(p => p.id === d.manager) || {}).name || '';
      return '<button class="v5-row" data-go="dept:' + esc(d.id) + '" style="background:var(--navy2);border:1px solid var(--line);border-radius:16px;margin-bottom:10px;width:100%">' +
        '<span class="main"><span class="t">' + esc(d.name) + (mgr ? ' · ' + esc(mgr) : '') + '</span>' +
        '<span class="s">' + d.seats.length + ' في الفريق' +
        ' · ' + d.open + ' شغل مفتوح' + (d.late == null ? ' · متأخر بيتسجل' : ' · ' + d.late + ' متأخر') +
        ' · ' + d.reportsLive + (d.reportsLive === 1 ? ' تقرير شغال' : ' تقارير شغالة') + '</span></span>' +
        '<span class="arw" aria-hidden="true"></span></button>';
    }).join('') + '<button class="v5-row" data-go="managers" style="background:var(--navy2);border:1px solid var(--line);border-radius:16px;margin-bottom:10px;width:100%">' +
      '<span class="main"><span class="t">المديرين</span><span class="s">كل قسم ومديره في سطر واحد</span></span>' +
      '<span class="arw" aria-hidden="true"></span></button>'
      || '<div class="v5-big-empty"><div class="t">مفيش أقسام مسجلة</div></div>';
  }

  function scrDept(c, id, h) {
    const d = h.departments.find(x => x.id === id);
    if (!d) return '<div class="v5-big-empty"><div class="t">القسم مش موجود</div></div>';
    /* today, for this department only, from the same rows النهاردة reads */
    let out = '<div class="v5-kpis">' +
      kpi('الفريق', d.seats.length, '') +
      kpi('شغل مفتوح', d.open, '') +
      (d.today.doneCounted ? kpi('خلص النهاردة', d.today.done, '') : kpi('خلص النهاردة', 'بيتسجل', 'مفيش وقت إغلاق على التاسكات')) +
      (d.today.late == null ? kpi('متأخر', 'بيتسجل', 'ميعاد مش مسجل') : kpi('متأخر', d.today.late, '')) +
      '</div>';

    /* who is in here and what each of them is on, right now */
    out += '<div class="v5-sec">الفريق<span class="ln"></span><span class="n">' + d.seats.length + '</span></div>';
    out += '<div class="v5-card"><div class="v5-seats">' + (d.seats.map(p => {
      const cur = (d.current || []).find(x => x.personId === p.id) || {};
      const open = c.tasks.filter(t => t && t.status !== 'done' && t.status !== 'canceled' && t.person === p.id).length;
      const w = h.waiting.list.find(x => x.personId === p.id);
      return seatHTML(p.id, avatarHTML(p) +
        '<span class="nm"><b>' + esc(p.name) + '</b>' + aiTag(p.id) + '<span>' + (cur.title ? esc(cur.title) : (open ? open + ' شغل مفتوح' : 'مفيش شغل مفتوح')) + '</span></span>' +
        '<span class="st">' + (w ? '<span class="v5-pill warn">مستني ' + esc(U.ago(w.minutes)) + '</span>' : '') + '</span>' +
        '<span class="go" aria-hidden="true"></span>');
    }).join('') || '<div class="why" style="padding:8px 0">مفيش حد متسجل في القسم ده.</div>') + '</div></div>';

    /* seats are not people. Five of the six in التطوير have no desk of their own yet, and a desk
       line that read «1 مكتب» against six names would be a number he would catch. The member count
       above is the truth; this line only exists while the desks do not. */
    if (d.seated < d.seats.length)
      out += '<div class="v5-note">مكاتب لسه بتتظبط: ' + d.seated + ' من ' + d.seats.length +
        ' ليهم مكتب في القسم ده، والباقي شغالين من غير مكتب.' + '</div>';

    /* what in this department is waiting on him: a place he can enter is a place he acts in */
    const dWait = h.waiting.list.filter(x => d.seats.some(s => s.id === x.personId));
    out += '<div class="v5-sec">مستني منك هنا<span class="ln"></span><span class="n">' + dWait.length + '</span></div>';
    out += dWait.length
      ? '<div class="v5-card gold">' + dWait.slice(0, 4).map(x =>
          seatHTML(x.personId, avatarHTML({ id: x.personId, name: x.name }) +
          '<span class="nm"><b>' + esc(x.name) + '</b>' + aiTag(x.personId) + '<span>' + esc(x.text) + '</span></span>' +
          '<span class="st">' + esc(U.ago(x.minutes)) + '</span><span class="go" aria-hidden="true"></span>')).join('') + '</div>'
      : '<div class="v5-card"><div class="why">مفيش حد في القسم ده مستني رد منك.</div></div>';

    out += '<div class="v5-sec">تقارير القسم<span class="ln"></span></div>';
    out += d.reports.length ? '' : '<div class="v5-note">مفيش تقرير متعرّف للقسم ده لحد دلوقتي. ' +
      'الشغل اللي فيه ظاهر فوق، لكن الأرقام بتتقرا من تقارير، ومفيش واحد متسجل على ' + esc(d.name) + '.</div>';
    out += '<div class="v5-rows">' + d.reports.map(r =>
      '<button class="v5-row" data-go="report:' + esc(r.id) + '"><span class="main">' +
      '<span class="t">' + esc(r.name) + '</span><span class="s">' + esc(r.sub) + '</span></span>' +
      '<span class="end">' + pill(r.st) + '</span></button>').join('') + '</div>';
    return out;
  }

  /* ---------- screen: managers ----------
     A manager is a role, not a place people sit in, so this is not a department screen: one row per
     department with its manager and the three things a manager is actually asked about. */
  function scrManagers(c, h) {
    const rows = h.departments.map(d => {
      const mgr = d.manager ? c.people.find(p => p.id === d.manager) : null;
      const dWait = h.waiting.list.filter(x => d.seats.some(s => s.id === x.personId));
      return { d, mgr, wait: dWait.length, oldest: dWait[0] || null };
    });
    /* a zero here would say his office has no managers. If no department carries a manager id,
       the figure is not computed and it says so — once, not six times down the list. */
    const anyMgr = rows.some(r => r.mgr);
    let out = '<div class="v5-kpis">' +
      kpi('أقسام', rows.length, '') +
      (anyMgr ? kpi('مديرين مسجلين', rows.filter(r => r.mgr).length, '')
              : kpi('مديرين مسجلين', 'بيتسجل', 'القسم مش متسجل عليه مدير')) +
      (h.late.trustworthy ? kpi('متأخر في المكتب', h.late.lateCount, '') : kpi('متأخر', 'بيتسجل', 'ميعاد مش مسجل')) +
      kpi('مستني رد منك', h.waiting.count, h.waiting.scope) +
      '</div>';

    out += '<div class="v5-sec">كل قسم ومديره<span class="ln"></span></div>';
    out += '<div class="v5-rows">' + rows.map(r =>
      '<button class="v5-row" data-go="dept:' + esc(r.d.id) + '"><span class="main">' +
      '<span class="t">' + esc(r.d.name) + '</span>' +
      '<span class="s">' + (r.mgr ? 'المدير: ' + esc(r.mgr.name) + ' · '
        : (r.d.manager ? 'المدير مسجل، الاسم مش محمّل · ' : '')) +
        r.d.open + ' شغل مفتوح' + (r.d.today.late == null ? ' · متأخر بيتسجل' : ' · ' + r.d.today.late + ' متأخر') +
      '</span>' +
      (r.wait ? '<span class="v5-pill warn">' + r.wait + ' مستني</span>' : '') +
      '</span><span class="arw" aria-hidden="true"></span></button>').join('') + '</div>';

    if (!anyMgr) out += '<div class="v5-note">مفيش قسم متسجل عليه مديره. الأرقام هنا من الشغل نفسه، والاسم بيتكتب أول ما يتسجل.</div>';
    out += '<div class="v5-note">ده عرض على الأقسام كلها، مش قسم. المدير بيمسك قسم، فمكانه هنا مش جوه قسم.</div>';
    return out;
  }

  /* ---------- screen: every conversation ----------
     He asked for a place to open the chat from, without going through a department or a card first.
     One row per person, the same conversation the department screen shows, and the tap opens it. */
  /* ===== DOES HE EVEN GET TOLD? =====
     The server sends, but a phone that never allowed notifications shows nothing — and nothing in the app said so.
     This line is drawn from the browser's own permission and the app's push state, and it says the truth in one
     sentence with one button that fixes it. */
  function pushBanner(){
    try {
      /* a browser that cannot do it, or a page that is not https, is a fact — said once, plainly, not drawn as a
         button that will never work */
      if (typeof Notification === 'undefined'){
        return '<div class="v5-notif"><b>المتصفح ده مش بيدعم الإشعارات.</b>' +
          '<span>المكتب شغال عادي، بس مش هيبعتلك تنبيه — لازم تفتحه عشان تشوف الجديد.</span></div>';
      }
      if (!window.isSecureContext){
        return '<div class="v5-notif"><b>الإشعارات محتاجة اتصال آمن (https).</b>' +
          '<span>افتح المكتب من الرابط الرسمي، وبعدها الإشعارات تشتغل.</span></div>';
      }
      const perm = Notification.permission;
      const st = (typeof window.__pushState !== 'undefined') ? window.__pushState : '';
      const live = (typeof window.__pushLive !== 'undefined') ? window.__pushLive : null;
      let standalone = false;
      try { standalone = !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || !!navigator.standalone; } catch(e){}
      /* ===== A GRANTED PHONE IS NOT A BROKEN ONE =====
         This read `__pushState === 'ok'`, a flag that is only true at the end of a full re-registration in this
         page load. On Mohamed's phone the notifications were arriving and this banner still said «متوقفة» — «تبقى
         شغالة وتظهر إن هي مش شغالة ده عيب عندنا». Now: granted plus anything except a CHECKED «no» draws nothing.
         `__pushLive` is null until the app has actually looked, and «not looked yet» is never «stopped». */
      if (perm === 'granted' && live !== false) return '';
      if (perm === 'granted' && (st === 'ok' || st === '')) return '';
      /* ===== AN INSTALLED APP ASKS THE APP, NOT THE SITE =====
         In standalone the permission belongs to the home-screen app, so the browser's own refusal says nothing about
         it. The banner steps out of the way and offers a plain retry instead of an explanation about Chrome. */
      if (standalone){
        /* «مش مظبوطة… جرّب تاني» was two dead ends in one line: it named no cause and offered a retry that could not
           change anything, because in the installed app the permission lives in the phone's settings, not the page.
           Say where the switch is, and put the steps one tap away. */
        /* HIS WORDS ARE THE HEADLINE: «التنبيهات متوقفة». Everything the long version explained lives one tap
           away in the steps sheet, where it belongs — a banner is a state, not a manual. */
        autoNotifHow();
        return '<div class="v5-notif"><b>الإشعارات مقفولة</b>' +
          '<span class="v5-notif-why">شغّلها عشان الرسايل توصلك.</span>' +
          '<button data-notif-how="1">إزاي أشغّلها؟</button></div>';
      }
      /* Chrome stops asking once the question has been dismissed twice. Asking again does nothing — so in `denied`
         the button explains instead of re-asking. */
      if (perm === 'denied' || !('PushManager' in window)){
        /* ===== THE BANNER COMES FROM THE APP, NOT FROM HERE =====
           These lines used to live in this file as a second copy of the app's own pushState() strings, and the copy
           is the one that reached the screen: «بتتفتح من إعدادات كروم» while the app had already been corrected.
           One source now — the app answers, this draws the answer. */
        const b = (typeof window.__notifBanner === 'function') ? window.__notifBanner() : null;
        if (!b || !b.msg) return '';
        return '<div class="v5-notif bad">' +
          (b.title ? '<b>' + esc(b.title) + '</b>' : '') +
          '<span class="v5-notif-why">' + esc(b.msg) + '</span>' +
          (b.btn ? '<button data-notif-retry="1">' + esc(b.btn) + '</button>' : '') + '</div>';
      }
      return '<div class="v5-notif"><b>الإشعارات مقفولة</b>' +
        '<span class="v5-notif-why">هتشوف الرسايل هنا لما تفتح المكتب.</span>' +
        '<button data-notif-on="1">شغّلها</button></div>';
    } catch(e){ return ''; }
  }
  /* ===== A SHEET NOBODY TAPS IS A SHEET NOBODY READS =====
     The banner said «التنبيهات متوقفة» and put the two steps behind «إزاي أفتحها؟». Measured on his phone: the
     banner was on screen and the steps never were. So the first time the app finds itself unable to notify, the
     steps open by themselves — ONCE per device, recorded in localStorage before they open, and never again after
     he closes them. The banner button keeps working, so nothing is lost if he wants them back. */
  function autoNotifHow(){
    try {
      if (localStorage.getItem('mjNotifHowClosed')) return false;
      localStorage.setItem('mjNotifHowClosed', '1');
      setTimeout(function(){ try { notifHowSheet(); } catch(e){} }, 700);
      return true;
    } catch(e){ return false; }
  }
  /* the two ways out of a browser-level refusal, in the order that actually works */
  function notifHowSheet(){
    let el = document.getElementById('notifhow');
    if (!el){
      el = document.createElement('div');
      el.id = 'notifhow';
      el.innerHTML = '<div class="nh-wrap"><div class="nh-handle"></div>' +
        '<div class="nh-head"><b>إزاي أسمح بالإشعارات؟</b><button class="nh-x" aria-label="قفل">✕</button></div>' +
        '<div class="nh-step"><span class="nh-n">١</span><div><b>الأسهل: ثبّت المكتب على الشاشة</b>' +
        '<p>قايمة كروم (⋮) → «إضافة إلى الشاشة الرئيسية» → افتحه من الأيقونة → وافق على الإشعارات.</p></div></div>' +
        '<div class="nh-step"><span class="nh-n">٢</span><div><b>أو من جوه الموقع</b>' +
        '<p>دوس على القفل (أو الأيقونة) جنب العنوان → «الأذونات» → «الإشعارات» → «السماح» → اعمل تحديث للصفحة.</p></div></div>' +
        '<div class="nh-note">الإشعارات مربوطة بجهازك: لو قفلتها من إعدادات الموبايل، المكتب مش يقدر يفتحها لوحده — لازم تفتحها من هناك.</div>' +
        /* الفوتر بيقري رقم المنتج، مش سلسلة البيلد الداخلية (قرار محمد: «v1.2.2» على الشاشة) */
        '<div class="nh-build">' + esc(String((typeof window !== 'undefined' && (window.__mjPublic || window.__mjBuild)) || '')) + '</div>' +
        '<button class="nh-done" data-notif-close="1">تمام</button></div>';
      document.body.appendChild(el);
      el.addEventListener('click', function(ev){
        if (ev.target === el || (ev.target.closest && ev.target.closest('.nh-x, [data-notif-close]'))){ el.classList.remove('open'); }
      });
    }
    el.classList.add('open');
  }
  try { window.__notifHowSheet = notifHowSheet; } catch(e){}
  /* the quiet line under the conversations: who is here, how fresh the answer is, and one press to ask again */
  function presenceBar(){
    try { if (typeof window.__presenceBar === 'function') return window.__presenceBar(); } catch(e){}
    return '';
  }
  /* ===== صفحة الفريق (المعتمدة 19 ديسمبر) =====
     نفس الكروت والهوية، بس ناس حقيقية: صورة، اسم، شغل، آخر رسالة، الوقت، نقطة أونلاين، عدّاد ما اتقراش، وشريط
     ذهبي لو مستني ردك. فوقها ٣ تابات بتفلتر فعلًا، والترتيب هو اللي قاله بالحرف — جاي من `chats(c)` نفسه. */
  /* صورة الشخص من صف الموظف، ولو مفيش: صورة بديلة من المشروع (مش حرف) */
  function personPhoto(c, pid){
    try {
      if (typeof EXT.portraitOf !== 'function') return '';
      const p = (c.people || []).filter(x => String(x.id) === String(pid))[0] || null;
      return EXT.portraitOf(p) || '';
    } catch(e){ return ''; }
  }

  const EMPLOYEE_REMOVE_CONFIRM = 'هيتشال من المكتب، وحسابه يتقفل، وأرقامه ترجع للخزنة. تاريخه بيفضل زي ما هو، وتقدر ترجّعه في أي وقت.';
  let employeeActionPending = '';
  function employeeApp(){ try { return root.__app || null; } catch(e){ return null; } }
  function employeeProfiles(){
    try {
      const rows = EXT.profiles ? EXT.profiles() : ((employeeApp() || {}).PROFILES || []);
      return Array.isArray(rows) ? rows : [];
    } catch(e){ return []; }
  }
  function profilePersonId(p){ return String((p && (p.personId || p.employee_id || p.employeeId)) || ''); }
  function profileForPerson(pid){
    const id = String(pid || '');
    return employeeProfiles().find(function(p){ return p && profilePersonId(p) === id; }) || null;
  }
  function employeeRoleKey(p){ return String((p && (p.role || p.role_key || p.roleKey)) || '').trim().toLowerCase(); }
  function protectedEmployeeRole(role){
    const k = String(role || '').trim().toLowerCase();
    return k === 'owner' || k === 'super' || k === 'المالك' || k === 'مالك' || k === 'سوبر أدمن' || k === 'سوبر ادمن';
  }
  function employeePerson(c, pid){
    const id = String(pid || '');
    try {
      const db = EXT.db ? EXT.db() : null;
      const people = (db && db.people) || (c && c.people) || [];
      return people.find(function(p){ return p && String(p.id) === id; }) || null;
    } catch(e){ return null; }
  }
  function employeeSelfId(c){
    try {
      const app = employeeApp(), current = app && app.CURRENT;
      return String((current && current.personId) || ((c && c.me) && (c.me.personId || c.me.person_id)) || '');
    } catch(e){ return ''; }
  }
  function employeeCallerCanManage(){
    try {
      const current = (employeeApp() || {}).CURRENT;
      const role = String((current && current.role) || '').trim().toLowerCase();
      return role === 'owner' || role === 'super';
    } catch(e){ return false; }
  }
  function employeeTargetRoleKnownAndUnprotected(c, pid){
    const p = employeePerson(c, pid), profile = profileForPerson(pid);
    const roles = [employeeRoleKey(p), employeeRoleKey(profile)].filter(Boolean);
    if (!roles.length || roles.some(protectedEmployeeRole)) return false;
    const ar = String((p && (p.role_ar || (p.data && p.data.role_ar))) || (profile && profile.role_ar) || '').trim();
    if (protectedEmployeeRole(ar)) return false;
    return true;
  }
  function canRemoveEmployee(c, pid){
    const id = String(pid || '');
    const mine = employeeSelfId(c);
    return !!(employeeCallerCanManage() && id && mine && id !== mine && employeeTargetRoleKnownAndUnprotected(c, id));
  }
  function employeeIsActive(pid){
    const p = profileForPerson(pid);
    return !p || p.active !== false;
  }
  function removedEmployees(c){
    if (!employeeCallerCanManage()) return [];
    const out = [], seen = Object.create(null), mine = employeeSelfId(c);
    employeeProfiles().forEach(function(profile){
      const id = profilePersonId(profile);
      if (!profile || profile.active !== false || !id || id === mine || seen[id]) return;
      if (!employeeTargetRoleKnownAndUnprotected(c, id)) return;
      seen[id] = true;
      const person = employeePerson(c, id) || {};
      let role = '';
      try {
        if (EXT.roleOf){ const got = EXT.roleOf(person); role = (got && got.label) || ''; }
      } catch(e){}
      out.push({ id:id, name:String(person.name || profile.name || profile.username || 'موظف'), role:String(role || person.role_ar || profile.role_ar || profile.role || ''), person:person, profile:profile });
    });
    return out;
  }
  function tmRow(c, allowRemove) {
    return function(r){
      const pid = String(r.personId || r.person_id || '');
      const canRemove = !!(allowRemove && canRemoveEmployee(c, pid));
      const img = personPhoto(c, pid);
      const when = r.minutes == null ? '' : (r.minutes < 60 ? num(r.minutes) + ' د' : U.ago(r.minutes));
      const buttonStyle = canRemove ? ' style="width:auto;flex:1 1 auto;min-width:0;margin:0"' : '';
      const chatButton = '<button class="tm-row' + (r.waiting ? ' wait' : '') + '" data-v5chat="' + esc(pid) + '"' + buttonStyle + '>' +
        '<span class="tm-av' + (img ? ' has-img' : '') + '"' + (img ? ' style="background-image:url(\'' + esc(img) + '\')"' : '') + '>' +
          (img ? '' : '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.6-3.6 4.2-5.2 7.5-5.2s5.9 1.6 7.5 5.2"/></svg>') +
          (r.online ? '<i class="tm-on"></i>' : '') + '</span>' +
        '<span class="tm-tx"><b>' + esc(r.name || '') + '</b>' +
          (r.roleAr ? '<i class="tm-role">' + esc(r.roleAr) + '</i>' : '') +
          (!r.online && r.seen ? '<i class="tm-role tm-seen">' + esc(r.seen) + '</i>' : '') +
          (r.text ? '<i class="tm-last">' + esc(r.text) + '</i>' : '') + '</span>' +
        '<span class="tm-end">' + (when ? '<i class="tm-time">' + esc(when) + '</i>' : '') +
          (r.unread > 0 ? '<b class="tm-badge">' + num(r.unread) + '</b>' : '') + '</span></button>';
      if (!canRemove) return chatButton;
      return '<div style="display:flex;align-items:stretch;gap:6px;margin:0 0 8px">' + chatButton +
        '<button type="button" data-v5remove="' + esc(pid) + '" aria-label="شيل من المكتب" style="flex:0 0 92px;border:1px solid rgba(255,100,100,.38);border-radius:12px;background:rgba(150,35,40,.18);color:#ffc6c6;font:700 11px/1.35 system-ui,sans-serif;padding:7px 5px">شيل من المكتب</button></div>';
    };
  }
  function removedEmployeeRow(c, r){
    const img = personPhoto(c, r.id);
    const person = r.person || {};
    return '<div style="display:flex;align-items:stretch;gap:6px;margin:0 0 8px">' +
      '<div class="tm-row" style="flex:1 1 auto;min-width:0;margin:0">' +
        '<span class="tm-av' + (img ? ' has-img' : '') + '"' + (img ? ' style="background-image:url(\'' + esc(img) + '\')"' : '') + '>' +
          (img ? '' : '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.6-3.6 4.2-5.2 7.5-5.2s5.9 1.6 7.5 5.2"/></svg>') + '</span>' +
        '<span class="tm-tx"><b>' + esc(r.name) + '</b>' + (r.role ? '<i class="tm-role">' + esc(r.role) + '</i>' : '') +
          '<i class="tm-last">اتشال من المكتب</i></span></div>' +
      '<button type="button" data-v5restore="' + esc(r.id) + '" aria-label="رجّعه" style="flex:0 0 92px;border:1px solid rgba(230,182,76,.42);border-radius:12px;background:rgba(230,182,76,.13);color:#f2d48e;font:700 12px/1.35 system-ui,sans-serif;padding:7px 5px">رجّعه</button></div>';
  }
  function closeEmployeeConfirm(){
    try { const box = document.getElementById('v5-pgset-sheet'); if (box) box.remove(); } catch(e){}
  }
  function openEmployeeRemoveConfirm(c, pid, rerender){
    const id = String(pid || ''), profile = profileForPerson(id);
    if (!canRemoveEmployee(c, id) || !profile || profile.active === false){
      v5toast('حالة الموظف اتغيرت — حدّث الصفحة', false); return;
    }
    closeEmployeeConfirm();
    const box = document.createElement('div');
    box.id = 'v5-pgset-sheet';
    box.setAttribute('role', 'presentation');
    box.innerHTML = '<div class="pg-wrap" role="dialog" aria-modal="true" aria-labelledby="v5-remove-title">' +
      '<div class="pg-head"><b id="v5-remove-title" style="color:#e6b64c">تأكيد الإزالة</b>' +
        '<button type="button" class="pg-x" data-v5remove-cancel="1" aria-label="إلغاء">✕</button></div>' +
      '<p style="margin:0 6px 12px;color:#eaf1f9;font-size:14px;line-height:1.7">' + esc(EMPLOYEE_REMOVE_CONFIRM) + '</p>' +
      '<div style="display:flex;gap:8px;margin:0 6px">' +
        '<button type="button" class="pg-row" data-v5remove-confirm="' + esc(id) + '" style="flex:1;margin:0;justify-content:center;background:rgba(150,35,40,.22);border-color:rgba(255,100,100,.4);color:#ffc6c6"><b style="font-size:13px">شيل من المكتب</b></button>' +
        '<button type="button" class="pg-row" data-v5remove-cancel="1" style="flex:0 0 82px;margin:0;justify-content:center"><b style="font-size:13px">إلغاء</b></button>' +
      '</div></div>';
    document.body.appendChild(box);
    box.addEventListener('click', function(ev){
      const confirmBtn = ev.target.closest('[data-v5remove-confirm]');
      if (confirmBtn){
        ev.preventDefault(); ev.stopPropagation();
        const targetId = confirmBtn.getAttribute('data-v5remove-confirm');
        closeEmployeeConfirm();
        runEmployeeAction(c, targetId, false, rerender);
        return;
      }
      if (ev.target.closest('[data-v5remove-cancel]') || ev.target === box){
        ev.preventDefault(); ev.stopPropagation(); closeEmployeeConfirm();
      }
    });
    try { const cancel = box.querySelector('[data-v5remove-cancel]'); if (cancel) cancel.focus(); } catch(e){}
  }
  async function runEmployeeAction(c, pid, restore, rerender){
    const id = String(pid || '');
    if (employeeActionPending) return;
    if (!employeeCallerCanManage() || !id || !employeeSelfId(c) || id === employeeSelfId(c) || !employeeTargetRoleKnownAndUnprotected(c, id)){
      v5toast('الإجراء ده مش متاح للحساب ده', false); return;
    }
    const profile = profileForPerson(id);
    if (restore ? (!profile || profile.active !== false) : (!profile || profile.active === false)){
      v5toast('حالة الموظف اتغيرت — حدّث الصفحة', false); return;
    }
    const app = employeeApp();
    if (!app || !app.SB || typeof app.SB.rpc !== 'function'){
      v5toast('مش قادر أوصل لإجراء الموظفين دلوقتي', false); return;
    }
    employeeActionPending = id;
    try { if (rerender) rerender(); } catch(e){}
    try {
      const args = restore ? { p_employee_id:id, p_restore:true } : { p_employee_id:id };
      const result = await app.SB.rpc('employee_remove', args);
      if (result && (result.error || result.data === false || (result.data && result.data.ok === false))) throw (result.error || new Error('employee_remove was not accepted'));
      profile.active = !!restore;
      employeeActionPending = '';
      teamTab = restore ? 'all' : 'removed';
      try { if (rerender) rerender(); } catch(e){}
      v5toast(restore ? 'رجع للمكتب' : 'اتشال من المكتب', true);
    } catch(e){
      employeeActionPending = '';
      try { if (rerender) rerender(); } catch(x){}
      v5toast('مش قادر أغيّر حالة الموظف دلوقتي', false);
    }
  }

  /* ===== شاشة البداية (المعتمدة 19 ديسمبر) =====
     تحية بالوقت + صورتك، وزرارين فوق (أون لاين / مستني ردك)، وتحتهم تلات كروت: الفريق والفريق الذكي والجروبات.
     كل رقم محسوب من `chats(c)` — نفس الدالة اللي بتبني شاشة المحادثات، فمفيش رقم مكتوب في الكود. */
  function greet(c){
    try {
      const h = new Date(c.now).getHours();
      return h < 12 ? 'صباح الخير' : h < 17 ? 'نهارك سعيد' : 'مساء الخير';
    } catch(e){ return 'أهلاً'; }
  }
  function myPhoto(c){
    try {
      if (typeof EXT.portraitOf !== 'function') return '';
      const me = (c.people || []).filter(x => String(x.id) === String((c.me && c.me.personId) || ''))[0] || null;
      return EXT.portraitOf(me) || '';
    } catch(e){ return ''; }
  }
  /* ===== مسند واحد لكل معنى، تستخدمه الكروت والصفحات =====
     الكارت والصفحة ما يقدروش يختلفوا لو الاتنين بيسألوا نفس الدالة على نفس الصفوف. */
  const _isGroup = r => String((r && r.kind) || '') === 'group';
  const _isBot = r => { const k = String((r && r.kind) || ''); return k === 'ai' || k === 'virtual'; };
  /* أونلاين = إنسان عنده heartbeat. الموظف الذكي مش أونلاين، هو شغال أو مش شغال. */
  const _online = r => !_isGroup(r) && !_isBot(r) && !!r.online;
  /* ===== «مستني ردك» = رسالة منهم لسه مقروءتش، وخلاص =====
     «انا قريت وخلاص مش عايز ارد ما يفضلش محطوط لي هنا» — reading is the clear, not replying. `r.waiting` is
     exactly that fact (the last message is theirs and this person has not read it), computed once in the chat rows.
     This used to add `|| r.unread > 0`, a SECOND definition of the same thing, so the page header, the card and the
     list could each answer differently — 10 in the header, one card, 1 on the home screen. One predicate now. */
  const _waiting = r => !_isGroup(r) && !!r.waiting;
  const _working = r => _isBot(r) && !!r.working;
  /* one predicate for «مستني ردك», groups included: the last message is theirs and it has not been read */
  const _groupWaiting = r => _isGroup(r) && !!r.waiting;
  /* ===== «محدش يعدّ نفسه» =====
     His rule in his own words, 20 Dec. Each account shows only the OTHER people who are online: at his account,
     with both phones open, the number is 1 (Anas), and at Anas's it is 1 (him). Never 2.
     This replaces `_meOpenOf`, which added one for himself whenever his own heartbeat had landed — and that is
     exactly how the same screen carried two different numbers: the pill at the top counted the rows (1, Anas),
     and the team card below added himself (2). Same data, same instant, two answers. There is one counter now. */
  const _myPid = function(cc){
    try {
      const me = (cc && cc.me) || null;
      return String((me && (me.personId || me.person_id)) || '');
    } catch(e){ return ''; }
  };
  const _rowPid = function(r){
    try { return String((r && (r.personId || r.person_id || r.id)) || ''); } catch(e){ return ''; }
  };
  /* ONLINE, MINUS ME. Unknown rows are kept only when this account has no person id to compare against —
     a missing id must not turn into «nobody is here». */
  const _openList = function(cc, list){
    const mine = _myPid(cc);
    return (list || []).filter(function(r){
      if (!_online(r)) return false;
      if (!mine) return true;
      return _rowPid(r) !== mine;
    });
  };
  const _openCount = function(cc, list){ return _openList(cc, list).length; };

  function scrHome(c, h) {
    const all = (h.chats && h.chats.rows) ? h.chats.rows : [];
    /* ===== NO NUMBER BEFORE THE DATA =====
       These counters were painted the instant the screen mounted, so «0» was drawn while the read was still in
       flight and read as «the office is empty». Until the first read has come back, the number is «—»: a dash says
       «I don't know yet», and a zero that means «I don't know» is what cost him two hours tonight. */
    const ready = !!(h.chats && h.chats.ready);
    const cnt = n => (ready ? num(n) : '—');
    const isGroup = _isGroup;
    const isBot = _isBot;
    const people = all.filter(r => !isGroup(r) && !isBot(r));
    const bots = all.filter(isBot);
    const groups = all.filter(isGroup);
    /* ===== رقم واحد لكل حاجة =====
       محمد شاف في سكرين واحد «مستني ردك 0» فوق و«9 مستنيين رد» في كارت الفريق الذكي. الاتنين كانوا صح بالنسبة
       لمجموعتهم — الزرار كان بيعد الناس بس، والكارت بيعد الموظفين الذكيين. الرقم اللي فوق بقى مجموع اللي تحت:
       كل الصفوف اللي على الشاشة (ناس + ذكيين)، وكل كارت بيعد صفوفه هو. */
    const nonGroup = all.filter(r => !isGroup(r));
    const onCount = list => list.filter(_online).length;
    const waitCount = list => list.filter(_waiting).length;
    const online = _openCount(c, nonGroup);
    const wait = waitCount(nonGroup);
    const me = String((c.me && c.me.name) || '');
    const first = me.split(' ')[0] || '';
    const img = myPhoto(c);
    const pill = (k, l, n, cls) => '<button class="hm-pill ' + cls + '" data-v5go="' + k + '"><i>' + esc(l) + '</i><b>' + cnt(n) + '</b></button>';
    /* ===== الكارت زي المعتمد بالحرف =====
       العنوان على اليمين، وتحته سطر الأرقام الملوّنة وصفّ صور الوجوه بنقط خضرا، والدايرة الذهبية على الشمال —
       عشان كده الدايرة آخر عنصر في الـDOM: الدرج RTL فآخر عنصر بيقع أقصى الشمال. */
    const facesOf = list => {
      const withImg = list.map(r => ({ r: r, img: personPhoto(c, r.personId) })).filter(x => x.img);
      const shown = withImg.slice(0, 4);
      const more = Math.max(0, list.length - shown.length);
      if (!shown.length) return '';
      return '<span class="hm-faces">' + shown.map(x =>
          '<i class="hm-face" style="background-image:url(\'' + esc(x.img) + '\')">' +
          (x.r.online ? '<u class="hm-on"></u>' : '') + '</i>').join('') +
        (more > 0 ? '<i class="hm-face more">+' + num(more) + '</i>' : '') + '</span>';
    };
    const card = (k, l, sub, n, cap, meta, list, cls) =>
      '<button class="hm-card' + (cls ? ' ' + cls : '') + '" data-v5go="' + k + '">' +
        '<span class="hm-tx"><b>' + esc(l) + '</b><i>' + esc(sub) + '</i>' +
          '<span class="hm-row2">' + (meta || '') + facesOf(list) + '</span></span>' +
        '<span class="hm-ring"><b>' + cnt(n) + '</b><i>' + esc(cap) + '</i></span></button>';
    return '<div class="hm-wrap">' +
      '<div class="hm-hello">' +
        '<span class="hm-av"' + (img ? ' style="background-image:url(\'' + esc(img) + '\')"' : '') + '>' +
          (img ? '' : '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.6-3.6 4.2-5.2 7.5-5.2s5.9 1.6 7.5 5.2"/></svg>') +
        '</span>' +
        '<span class="hm-hi"><b>' + esc(greet(c)) + (first ? ' يا ' + esc(first) : '') + '</b><i>' + esc((function(){ try { return window.__V5 && window.__V5.route === 'chats'; } catch(e){ return false; } })() ? '' : 'ده المكتب النهاردة') + '</i></span>' +
        '<button class="hm-3d" data-v5go="scene" aria-label="المكتب ثلاثي الأبعاد">◲</button>' +
      '</div>' +
      /* ===== اسم واحد لمعنى واحد =====
         التاب فوق كان مكتوب عليه «أون لاين» والكروت بتقول «فاتحين دلوقتي» — كلمتين لنفس الرقم، فمحمد يقرا
         الاتنين كأنهم حاجتين. اللي بيفتح التطبيق دلوقتي هو اللي الرقم بيقيسه، والكلمة بقت زي الكروت. */
      '<div class="hm-pills">' + (online ? pill('online', 'فاتحين دلوقتي', online, 'ok') : '') + pill('waiting', 'مستني ردك', wait, 'gold') + '</div>' +
      /* صف أفعال قصير، سطر واحد: مين أونلاين دلوقتي · ابدأ محادثة · مين مستني ردك */
      '<div class="hm-quick">' +
        '<button data-v5go="online">أونلاين</button>' +
        '<button data-v5newchat="1">محادثة جديدة</button>' +
        '<button data-v5go="waiting">مستنيين ردك</button>' +
      '</div>' +
      /* ===== الرقم صح والكلمة هي اللي كانت غلط =====
         «أونلاين» على تليفونه هو معناها إن حد تاني فاتح التطبيق — وهو نفسه مستثنى من الليستة، فالصفر
         يبان كأنه عطل. الكلمة بقت «فاتحين دلوقتي»، وبقى بيتعدّ هو نفسه معاهم لأنه فاتح فعلًا (نبضته
         شغالة). والأرقام نفسها ما اتغيّرتش في مصدرها: نفس `statusOf` ونفس النبضة.
         والفريق الذكي مش «شغالين» — هو في المكتب دايمًا؛ الشغل معناه حاجة تانية، فالكارت بيقول
         «في المكتب» ويعدّهم كلهم. */
      card('team', 'الفريق', 'الموظفين الحقيقيين اللي معاك', people.length, 'محادثة',
        '<span class="hm-meta">' + (function(){
            /* THE SAME NUMBER AS THE PILL ABOVE — it used to be that count plus one for himself, which is the
               «1 at the top, 2 below» he read on one screen. Nobody counts themselves, so it is the same variable. */
            var n = online;
            /* ===== NOBODY ONLINE IS AN EMPTY CELL, NOT A ZERO =====
               «خليها فاضية لما مفيش حد» — a zero reads as a measurement, an empty cell reads as «nobody». */
            return n ? '<i><b class="ok">' + cnt(n) + '</b> فاتحين دلوقتي</i>' : '';   /* empty, never 0 */
          })() + '<i><b class="gold">' + cnt(all.filter(r => _waiting(r) && !_isBot(r)).length) + '</b> مستنيين رد</i></span>', people) +
      card('agents', 'الفريق الذكي', 'موظفين بيشتغلوا معاك على طول', bots.length, 'محادثة',
        /* «في المكتب» is a DIFFERENT fact from «فاتحين دلوقتي»: an AI employee is always here and has no presence
           to be online with. Two facts, two words, each from its own single answer — and a zero is not printed. */
        '<span class="hm-meta"><i><b class="ok">' + cnt(bots.length) + '</b> في المكتب</i>' +
          (function(){ var wb = all.filter(r => _waiting(r) && _isBot(r)).length;
            return wb ? '<i><b class="gold">' + cnt(wb) + '</b> مستنيين رد</i>' : ''; })() + '</span>', bots, 'ai') +
      card('groups', 'الجروبات', 'جروبات المشاريع والعملاء', groups.length, 'جروب',
        (all.filter(_groupWaiting).length
          ? '<span class="hm-meta"><i><b class="gold">' + cnt(all.filter(_groupWaiting).length) + '</b> فيهم حاجة مستنياك</i></span>'
          : (groups.length ? '<span class="hm-tags">' + groups.slice(0, 3).map(r => '<i>' + esc(r.name || '') + '</i>').join('') + '</span>' : '')), groups) +
      '</div>';
  }
  /* قايمة مفلترة: أون لاين / مستني ردك / الفريق الذكي / الجروبات */
  function scrList(c, h, kind) {
    const all = (h.chats && h.chats.rows) ? h.chats.rows : [];
    const isGroup = _isGroup;
    const isBot = _isBot;
    let list = all, title = '';
    /* ===== أونلاين = أونلاين =====
       «الفلتر بتاع الاون لاين انا عايز الناس الاونلاين بس اللي تبان فيه، سواء من جوه الفريق او من بره.» The page
       used to append everybody who had ever been seen, so eight names showed under a title that said «أون لاين
       دلوقتي» — one of them twenty hours gone. The chip filters, and a filter that keeps everything is not a
       filter. It is the same `_openList` the counter uses, so the page and the number can never disagree. */
    if (kind === 'online'){ list = _openList(c, all); title = 'فاتحين دلوقتي'; }
    else if (kind === 'waiting'){ list = all.filter(_waiting); title = 'مستنيين ردك'; }
    else if (kind === 'agents'){ list = all.filter(isBot); title = 'الفريق الذكي'; }
    else if (kind === 'groups'){ list = all.filter(isGroup); title = 'الجروبات'; }
    /* «مفيش حد مطابق دلوقتي» على شاشة الجروبات بتقرا كأنها فلتر بحث. لو الجروبات مش ظاهرة، الكلام لازم
       يقول الحقيقة: مش إنه مفيش حد مطابق. */
    if (!list.length) return '<div class="v5-big-empty"><div class="t">' + esc(title) + '</div><div class="s">' +
      (kind === 'groups' ? 'مفيش جروبات ظاهرة على حسابك.' : 'مفيش حد مطابق دلوقتي.') + '</div></div>';
    /* ===== صفحة ضيّقة لازم تبان ضيّقة =====
       صفحة أونلاين للناس بس. من غير سطر يقول كده، محمد هيفتحها، يشوف صف واحد، ويفتكر إن التمنتاشر
       موظف ضاعوا. السطر ده بيقولها بالكلام. */
    const note = (kind === 'online')
      ? '<div class="tm-note">الناس بس — الموظفين الافتراضيين في «الفريق الذكي»</div>'
      : '';
    return '<div class="tm-wrap"><div class="tm-sum">' + esc(title) + ' · ' + num(list.length) + '</div>' + note + list.map(tmRow(c)).join('') + '</div>';
  }

  let teamTab = 'all';
  function scrTeam(c, h) {
    const all = (h.chats && h.chats.rows) ? h.chats.rows : [];
    const canManage = employeeCallerCanManage();
    if (teamTab === 'removed' && !canManage) teamTab = 'all';
    /* Disabled employee profiles leave the active conversation tabs and appear in «المتشالين». */
    const people = all.filter(r => {
      const k = String(r.kind || '');
      return k !== 'group' && k !== 'ai' && k !== 'virtual' && employeeIsActive(r.personId || r.person_id);
    });
    const online = _openList(c, people);
    const waiting = people.filter(_waiting);
    const removed = canManage ? removedEmployees(c) : [];
    const list = teamTab === 'online' ? online : teamTab === 'waiting' ? waiting : people;
    const tab = (k, l, n, cls) => '<button class="tm-tab' + (teamTab === k ? ' on' : '') + (cls ? ' ' + cls : '') +
      '" data-v5team="' + k + '">' + (n ? '<b>' + num(n) + '</b> ' : '') + esc(l) + '</button>';
    const activeMarkup = list.length ? list.map(tmRow(c, true)).join('') :
      '<div class="v5-big-empty"><div class="t">مفيش حد هنا دلوقتي</div><div class="s">التاب ده بيفلتر الفريق الحقيقي — مفيش حد مطابق الآن.</div></div>';
    const removedMarkup = removed.length ? removed.map(function(r){ return removedEmployeeRow(c, r); }).join('') :
      '<div class="v5-big-empty"><div class="t">مفيش موظفين متشالين</div><div class="s">أي موظف يتشال من المكتب هيظهر هنا، وتقدر ترجّعه.</div></div>';
    return '<div class="tm-wrap">' +
      '<div class="tm-sum">' + num(people.length) + ' محادثة' +
        (online.length ? ' · ' + num(online.length) + ' فاتحين دلوقتي' : '') +
        ' · ' + num(waiting.length) + ' مستنيين رد</div>' +
      '<div class="tm-tabs">' + tab('all', 'الكل', people.length) + tab('online', 'فاتحين دلوقتي', online.length, 'ok') +
        tab('waiting', 'مستني ردك', waiting.length) + (canManage ? tab('removed', 'المتشالين', removed.length) : '') + '</div>' +
      (teamTab === 'removed' ? removedMarkup : activeMarkup) +
      '</div>';
  }

  function scrChats(c, h) {

    /* ===== AN UNLINKED ACCOUNT IS TOLD, NOT SHOWN AN EMPTY OFFICE =====
       A profile with no employee row has no conversations and no presence, and the screen drew nothing at all: a
       blank page with «0 محادثة» on it, which reads as «the office is empty» rather than «this account is not
       connected to a person yet». One sentence, and the way to fix it. */
    try {
      const mp = (typeof root.__myPersonId === 'function') ? String(root.__myPersonId() || '') : '';
      if (!mp){
        return '<div class="v5-big-empty"><div class="ic">!</div><div class="t">حسابك مش مربوط بملف موظف</div>' +
          '<div class="s">المحادثات والحضور بيتحسبوا على ملف الموظف، والحساب ده مش متوصل بملف. ' +
          'اطلب من الإدارة تربط الحساب بملفك، وبعدها المحادثات كلها هتظهر هنا.</div></div>';
      }
    } catch(e){}
    const ch = h.chats;
    /* THE THIRD BOX, ALWAYS THERE. He asked for a box in the same row as the other two, not a section
       that appears when something is unread: a thing that is only visible when it has content reads as
       not existing. It shows zero when nothing is unread, and it counts conversations, not messages.
       «مستنية ردك» answers a different question — who spoke last — so the two are not the same number and
       both belong here. */
    /* «25 في الفريق» reads as a headcount and he will read it as one, so the box now says what the number is
       made of instead of leaving him to guess why it is bigger than the real staff list under it. */
    /* ===== THE DOOR FROM THE ROSTER =====
       The list can only show threads that exist, and she had no thread with any of the AI employees she works with
       — so the list was correct and her screen was still empty. This is the roster, one tap from the list: pick a
       person and the DM opens (created if it is not there yet). */
    const canStart = (typeof EXT.startConversation === 'function');
    const startBtn = canStart ? '<button class="v5-newchat" data-v5newchat="1">+ محادثة جديدة</button>' : '';
    /* THE TWO TABS. Team is a messenger: people only. Staff is the work surface: AI employees only, and every row
       can become a work request. The unread section belongs to the team tab — an employee does not «wait for a
       reply» in the way a colleague does, it is asked for work. */
    const _isBotRow = (r) => {
      const k = String((r && r.kind) || '').trim().toLowerCase();
      /* a group is neither a colleague nor a robot: filing it as a bot is what kept it out of every section and
         out of the list entirely — it was «a bot» to the chips, «not a bot» to the bot section, and dropped */
      if (k === 'group') return false;
      if (k) return k !== 'human';
      try { return !!(window.__aiIds && window.__aiIds.length && window.__aiIds.indexOf(r.personId) >= 0); } catch(e){ return false; }
    };
    /* ===== THE HEADER IS A SEARCH FIELD AND FOUR CHIPS =====
       «شريط بحث فوق … شيبس فلترة تحته». The two old tabs survive as two of the chips, so nothing that was
       reachable before is unreachable now — «الفريق» is the people, «الافتراضيين» is the AI employees. */
    const _chip = function(k, label, n){
      return '<button class="v5-chip' + (chatsChip === k ? ' on' : '') + '" data-v5chip="' + k + '">' + label +
        (n ? '<span class="n">' + n + '</span>' : '') + '</button>';
    };
    const _unreadN = (ch.rows || []).filter(function(r){ return (r.unread || 0) > 0; }).length;
    const humansN = ch.rows.filter(r => String(r.kind || '') === 'human').length;
    /* THE AI EMPLOYEES ARE COUNTED FROM THE ROSTER, NOT FROM THE THREADS. `ch.total - humansN` counted
       conversations, so twelve of the seventeen AI employees — the ones nobody had messaged yet — were missing
       from the number and from the list under it. */
    let _roster = [];
    try { if (typeof EXT.aiRoster === 'function') _roster = EXT.aiRoster() || []; } catch(e){ _roster = []; }
    const _threadById = {};
    (ch.rows || []).forEach(function(r){ if (r && r.personId) _threadById[String(r.personId)] = r; });
    const staffRows = _roster.length
      ? _roster.map(function(p){
          const t = _threadById[String(p.id)];
          if (t) return Object.assign({}, t, { name: t.name || p.name, roleAr: t.roleAr || p.role_ar,
            role: t.role || p.role, kind: 'ai' });
          /* ===== AN AI EMPLOYEE'S ROW CARRIES ITS OWN MESSAGES =====
             These rows used to be born empty: `text:''`, `unread:0`. So an agent who had written and whose message he
             had never opened drew as «مفيش رسائل» with no badge, while a colleague in the same state drew with both.
             The count now comes from the same place the human rows get it — the person's own messages and the read
             marks — so «غير مقروء» means the same thing on both halves of the list. */
          /* the roster hands in a slim row; the messages live on the app's own person record */
          const _full = (c.people || []).filter(function(x){ return x && String(x.id) === String(p.id); })[0] || p;
          const _list = Array.isArray(_full.chat) ? _full.chat.filter(function(m){ return m && m.who !== 'sys'; }) : [];
          const _last = _list.length ? _list[_list.length - 1] : null;
          const _ts = _last ? (Number(_last.ts) || Date.parse(_last.ts) || 0) : 0;
          let _unread = 0;
          try {
            _unread = _list.filter(function(m){
              if (!m) return false;
              if (c.isMine && c.isMine(m)) return false;
              return !(c.isRead ? c.isRead(m) : m.readAt);
            }).length;
          } catch(e){ _unread = 0; }
          return { personId:String(p.id), name:p.name, roleAr:p.role_ar || '', role:p.role || '',
            kind:'ai', text:_last ? (c.previewText ? c.previewText(_last.text) : String(_last.text || '')) : '',
            mine:_last ? !!(c.isMine && c.isMine(_last)) : null,
            unread:_unread, minutes:_ts ? Math.round((Date.now() - _ts) / 60000) : null };
        })
      : null;
    /* ===== ONE PLACE THAT COUNTS, AND EVERY NUMBER READS IT =====
       On the live screen the «الافتراضيين» chip and the line under it printed two different numbers — the same
       quantity asked twice from two places is how that happens. There is one object now, computed once, and the
       chips and the line both read its fields: they cannot disagree because there is nothing to disagree with. */
    const NUMS = {
      humans: humansN,
      bots: staffRows ? staffRows.length : (ch.total - humansN),
      unread: _unreadN,
      /* «مستنية ردك» was the last message being somebody else's — a different question from «غير مقروء», and on the
         live screen the two sat side by side as ٩ and ٢ with the same words. It is named for what it is now. */
      lastTheirs: ch.waiting || 0
    };
    /* ===== THE FOUR BOXES ARE ONE LINE =====
       «مربعات الأرقام تتشال من فوق. لو محمد محتاجها، تبقى سطر واحد صغير.» The same four facts, in one thin line
       that costs a row of pixels instead of half the screen. */
    /* ===== NO STATUS STRIP ABOVE THE LIST =====
       «حدث الحضور: لسه مقارنش · مفيش ملف موظف مربوط بحسابك · حضورك مش بيتسجل» sat above the conversations — three
       sentences of internal state, in red, on the screen he opens most. It is gone from here; the banner is the one
       line that survives, and only when notifications really are not reaching him. */
    /* ===== WHOSE ACCOUNT AM I ON =====
       «محمد دلوقتي مش عارف هو على أكونت مين.» One line at the top of the conversations: his picture, his name, his
       role. It reads the signed-in person the app already knows, and draws nothing rather than a blank shape when
       that person is not linked. */
    const meBar = function(){
      try {
        const mp = (typeof root.__myPersonId === 'function') ? String(root.__myPersonId() || '') : '';
        const p = mp ? ((c.people || []).filter(function(x){ return x && String(x.id) === mp; })[0] || null) : null;
        const nm = (p && p.name) || (c.me && c.me.name) || '';
        if (!nm) return '';
        let role = (p && (p.role_ar || p.role)) || (c.me && (c.me.roleAr || c.me.role)) || '';
        return '<div class="v5-me">' + avatarHTML({ id: mp, name: nm }) +
          '<span class="v5-me-tx"><b>' + esc(nm) + '</b>' + (role ? '<i>' + esc(role) + '</i>' : '') + '</span>' +
          '<span class="v5-me-tag">أنت</span></div>';
      } catch(e){ return ''; }
    };
    let out = pushBanner() + meBar() +
      '<div class="v5-chathead">' +
        '<div class="v5-csearch"><span class="ic" aria-hidden="true">⌕</span>' +
          '<input data-v5search="1" type="search" inputmode="search" autocomplete="off" placeholder="ابحث في المحادثات" value="' + esc(chatsQuery) + '"></div>' +
        '<div class="v5-chips">' +
          _chip('all', 'الكل', 0) + _chip('unread', 'غير مقروء', NUMS.unread) +
          _chip('team', 'الفريق', NUMS.humans) + _chip('bots', 'الافتراضيين', NUMS.bots) +
        '</div>' +
        '<div class="v5-chatcount">' + arNum(NUMS.humans) + ' في الفريق · ' + arNum(NUMS.bots) + ' افتراضي' +
          ' · ' + arNum(NUMS.unread) + ' غير مقروء' +
          (NUMS.lastTheirs ? ' · ' + arNum(NUMS.lastTheirs) + ' آخر رسالة منهم' : '') + '</div>' +
      '</div>';
    /* ---------- TWO SECTIONS, AND THE KIND COMES FROM THE ROW ----------
       He asked for this twice: the AI employees in one place and the real people in another. The split
       reads `kind` off each conversation row, which came from that person's employee row. The first
       attempt asked a second array whether somebody was real, and on a live session that array was
       empty, so it drew one list and looked like it had ignored him. Now the row's own kind decides,
       and that array is only a tiebreak for a row that carries no kind at all.
       IF NO ROW CARRIES A KIND the split is not drawn and the single list stays: a broken kind column
       must not be able to put his whole team under «موظفين المكتب». */
    const _allRows = ch.rows || [];
    /* ===== THE STAFF TAB IS PER PERSON =====
       An AI employee belongs to a department, and so does the person looking. The app hands in the ids this account
       may see (department ∩ caps), and this tab uses them — it narrows, never widens. With no list handed in, the
       kind alone decides, which is the behaviour before this. */
    let _staffOk = null;
    try { if (typeof EXT.staffIds === 'function'){ const ids = EXT.staffIds(); if (Array.isArray(ids)) _staffOk = {}; if (Array.isArray(ids)) ids.forEach(function(x){ _staffOk[String(x)] = 1; }); } } catch(e){ _staffOk = null; }
    /* ===== ONE PLACE THAT DECIDES WHAT THE LIST SHOWS =====
       The chip sets which half of the office is on screen, the search narrows it by name or by the words of the
       last message, and «غير مقروء» is the only filter that reads the badge. All three are applied here, so the
       sections below never have to ask again. */
    const _q = String(chatsQuery || '').trim().toLowerCase();
    const _matches = function(r){
      if (!_q) return true;
      const hay = (String(r.name || '') + ' ' + String(r.text || '') + ' ' + String(r.roleAr || '')).toLowerCase();
      return hay.indexOf(_q) >= 0;
    };
    const _rows = _allRows.filter(function(r){
      const bot = _isBotRow(r);
      if (chatsChip === 'team' && bot) return false;
      if (chatsChip === 'bots' && !bot) return false;
      if (chatsChip === 'unread' && !((r.unread || 0) > 0)) return false;
      if (bot && _staffOk && !_staffOk[String(r.personId)]) return false;
      return _matches(r);
    });
    /* THREE-WAY, AND THE FALLBACK IS CHOSEN RATHER THAN LEFT TO CHANCE.
       'human' is a real person and ANY other kind is an AI employee. The rule is written that way on
       purpose: the column's values are not a closed set I can see from here, the live data says human|ai
       while my own note said human|virtual, and a rule that names one literal is a rule that silently
       stops matching the day the vocabulary moves. So the test is 'is it human', and everything else
       that carries a kind is office staff. A row with no kind at all is decided by
       whether that person has a body in the cast table — every virtual employee does and no real hire
       does — and only when that list is actually a non-empty array. If __castIds is missing, empty or not
       an array, it decides nothing and the row defaults to a human: a global that may not have loaded
       must never be the thing that files one of his own people among the robots. That is the same class
       of bug as the stale __app.DB, and it is not happening twice in one day.
       Filing a real person as a robot is visible and reads as the app not knowing who works there;
       the opposite mistake is invisible. So the default goes to the humans. */
    /* __aiIds first: __castIds now means everybody who has a body, which since the six real people got
       bodies is all twenty-five, and that list can no longer tell a robot from a colleague. */
    const _list = (Array.isArray(window.__aiIds) && window.__aiIds.length) ? window.__aiIds
                : ((typeof window.__castIds !== 'undefined' && Array.isArray(window.__castIds) && window.__castIds.length) ? window.__castIds : null);
    const _cast = _list;
    const kindOf = (r) => {
      const k = String((r && r.kind) || '').trim().toLowerCase();
      if (k === 'human') return 'human';
      /* a group is a conversation, not a colleague and not a robot: it gets its own section */
      if (k === 'group') return 'group';
      if (k) return 'bot';
      if (_cast && _cast.indexOf(r.personId) >= 0) return 'bot';
      return 'human';
    };
    /* ---------- «وارد جديد»: THE TOP SECTION, AND IT IS THE WHOLE POINT ----------
       He asked for it in his own words: a thread with a message from somebody else that he has not opened sits
       alone at the top; the moment he opens it the badge goes and it drops to its own section — «حتى لو ما
       ردتش». So membership here is unread>0 and nothing else, the read comes from message_reads when the thread
       is opened, and a row is in exactly one list: this one OR its kind's section, never both.
       AN EMPTY SECTION IS NOT DRAWN. A heading over nothing reads as a screen that lost his messages. */
    const _anyKind = _rows.some(r => !!String((r && r.kind) || '').trim());
    const rowHTML = (r) => {
      /* every row carries a role, not only the rows whose record happens to hold an Arabic one */
      let role = r.roleAr || '';
      if (!role){
        try {
          if (EXT.roleOf){
            /* the same record the header uses: id, role and the department, so the department-manager
               rule resolves here too and the list never disagrees with the header */
            const got = EXT.roleOf({ id: r.personId, role: r.role, role_ar: r.roleAr, _dept: r.dept });
            role = typeof got === 'string' ? got : ((got && got.label) || '');
          }
        } catch (e) {}
      }
      const when = r.minutes == null ? '' : U.ago(r.minutes);
      const line = r.text || (r.hasFile ? 'ملف' : '');
      /* THE GREEN DOT SAYS «هو هنا دلوقتي», so it is drawn from presence and only on a real person: an AI
         employee is always there and a dot on every robot would be a wall, not a signal. */
      const onDot = (r.online && kindOf(r) === 'human')
        ? '<span class="v5-on" title="أونلاين" aria-label="أونلاين"></span>' : '';
      const prefix = r.mine ? 'إنت: ' : '';
      const inner = avatarHTML({ id: r.personId, name: r.name }) +
        '<span class="cl-main">' +
          '<span class="cl-top"><b class="cl-nm">' + esc(r.name) + '</b>' + onDot + aiTag(r.personId) +
            '<span class="cl-when">' + esc(when) + '</span></span>' +
          '<span class="cl-sub"><span class="cl-txt">' + (line ? prefix + esc(line) : (role ? esc(role) : 'مفيش رسائل')) + '</span>' +
            (r.unread > 0 ? '<span class="cl-badge">' + arNum(r.unread) + '</span>' : '') +
          '</span>' +
        '</span>';
      return seatHTML(r.personId, inner);
    };
    const askBtn = (r) => (typeof EXT.askWork === 'function')
      ? '<button class="v5-askwork" data-v5askwork="' + esc(r.personId) + '">اطلب شغل</button>' : '';
    const _fresh = _rows.filter(r => (r.unread || 0) > 0);
    const _rest = _rows.filter(r => (r.unread || 0) <= 0);
    const _humans = _rest.filter(r => kindOf(r) === 'human');
    /* groups are their own section, drawn above the people: a group is a conversation he is part of, not a colleague */
    const _groups = _rest.filter(r => kindOf(r) === 'group');
    /* ===== THE AI EMPLOYEES ARE THE ROSTER TOO, NOT ONLY THE ONES WITH A THREAD =====
       Twelve of seventeen had never been messaged, so they were missing from the list entirely. They are added
       here when the chip is «الافتراضيين» or «الكل», and never while a search is narrowing — a search answers about
       what is on screen, not about the whole office. */
    let _bots = _rest.filter(r => kindOf(r) === 'bot');
    if (staffRows && chatsChip !== 'team' && !_q){
      const _have = {};
      _bots.forEach(function(r){ _have[String(r.personId)] = 1; });
      staffRows.forEach(function(r){
        const pid = String(r.personId);
        if (_have[pid]) return;
        if (_fresh.some(function(f){ return String(f.personId) === pid; })) return;
        _bots.push(r);
      });
    }
    /* ===== ONE GROUP, DRAWN ONLY WHEN IT HAS SOMETHING IN IT =====
       «تاب الفريق = البشريين بس · تاب الافتراضيين = الأيجنت بس · تاب الكل = الاتنين والفصل واضح جواه.» The heading
       over each group IS the separation in «الكل»; a heading over nothing is not drawn at all. */
    const _group = function(title, list, n){
      if (!list.length) return '';
      const head = title ? ('<div class="v5-sec">' + title + '<span class="ln"></span><span class="n">' +
        arNum(n == null ? list.length : n) + '</span></div>') : '';
      return head + '<div class="v5-rows">' + list.map(rowHTML).join('') + '</div>';
    };
    /* ===== ONE LIST INSIDE A TAB, SPLIT ONLY IN «الكل» =====
       «محمد داخل على تاب الفريق أصلًا — فمفيش معنى إننا نقسّمه تاني.» So the unread block and the group headings are
       only drawn in «الكل»: inside «الفريق» or «الافتراضيين» it is a single list, newest first. */
    if (chatsChip === 'bots'){
      const _one = _fresh.concat(_bots);
      out += _group('', _one);
    } else if (chatsChip === 'team'){
      const _one = _fresh.concat(_humans);
      out += _group('', _one);
    } else if (chatsChip === 'unread'){
      const _one = _fresh;
      out += _group('', _one);
    } else {
      if (_fresh.length){
        out += '<div class="v5-sec fresh">وارد جديد<span class="ln"></span><span class="n">' + arNum(_fresh.length) + ' محادثة</span></div>';
        out += '<div class="v5-rows fresh">' + _fresh.map(rowHTML).join('') + '</div>';
      }
      out += _group('الجروبات', _groups);
      out += _group('الفريق', _humans);
      out += _group('الموظفين الافتراضيين', _bots);
    }
    if (!_fresh.length && !_humans.length && !_bots.length && !_groups.length){
      out += '<div class="v5-note">' + (chatsChip === 'unread' ? 'مفيش حد مستني رد.' : 'مفيش محادثة بالاسم ده.') + '</div>';
    }
    if (!ch.total) out += '<div class="v5-card"><div class="why">مفيش حد في الفريق لسه.</div></div>';
    /* ===== THE NEW CONVERSATION IS A ROUND BUTTON IN THE CORNER =====
       «+ محادثة جديدة» was a full-width yellow bar across the top, the loudest thing on a screen about reading.
       It is the same tap, moved to where a messenger puts it. */
    if (canStart) out += '<button class="v5-fab" data-v5newchat="1" aria-label="محادثة جديدة">+</button>';
    return out;
  }

  /* ---------- screen: reports index ---------- */
  /* ---------- what each report would print right now ----------
     Every figure comes from the same aggregate the report's own screen reads, so a row and the screen it opens
     cannot disagree. A report with no source returns null and the row says what it is missing. */
  function reportFigure(id, c, h) {
    try {
      if (id === 'posts')  return { n: h.posts.total + ' عنصر', p: U.fmtMonth(h.posts.month) };
      if (id === 'deliv')  return { n: h.deliveries.weekCards + ' تسليم', p: 'الأسبوع ده' };
      if (id === 'late')   return { n: h.late.lateTasks.length + ' متأخر', p: 'النهاردة' };
      if (id === 'devwork'){
        const dev = c.tasks.filter(t => {
          const p = c.people.find(x => x.id === t.person);
          return p && (p.department_id || '') === 'dev';
        }).filter(t => t.due && t.due < c.today && t.status !== 'done' && t.status !== 'canceled');
        return { n: dev.length + ' متأخر', p: 'قسم التطوير' };
      }
      if (id === 'money')  return { n: num(h.money.total) + ' جنيه', p: 'المتعاقد عليه' };
      if (id === 'replies'){
        const r = replyStats(c);
        return r ? { n: 'متوسط الرد ' + durAr(r.avg), p: 'وسيط ' + durAr(r.med) + ' · من ' + r.n + ' سؤال' } : null;
      }
      return null;
    } catch (e) { return null; }
  }

  /* ---------- «تقرير ردودي»: measured, or nothing ----------
     The report said «محتاج بيانات» because nobody had ever computed it. The data it needs is already in the app:
     every message in every thread, with its sender and its timestamp. A pair is a question the team asked (a
     message that is not the owner's and carries «?» or «؟») followed by the owner's first answer after it, in the
     same thread. No pair means no number: the row keeps saying «محتاج بيانات» rather than printing a zero, because
     a zero would read as «he answers instantly», which is the opposite of having no data. */
  function replyPairs(c) {
    const out = [];
    (c.people || []).forEach(p => {
      const chat = (p.chat || []).slice().sort((a, b) => a.ts - b.ts);
      for (let i = 0; i < chat.length; i++) {
        const q = chat[i];
        if (!q || c.isMine(q)) continue;
        const txt = String(q.text || q.body || q.msg || q.caption || '');
        if (txt.indexOf('?') < 0 && txt.indexOf('؟') < 0) continue;
        for (let j = i + 1; j < chat.length; j++) {
          if (c.isMine(chat[j]) && chat[j].ts >= q.ts) { out.push((chat[j].ts - q.ts) / 60000); break; }
        }
      }
    });
    return out;
  }
  function durAr(mins) {
    if (!isFinite(mins)) return '—';
    if (mins < 1) return 'أقل من دقيقة';
    if (mins < 90) return Math.round(mins) + ' دقيقة';
    const h = mins / 60;
    return (h < 10 ? Math.round(h * 10) / 10 : Math.round(h)) + ' ساعة';
  }
  function replyStats(c) {
    const pairs = replyPairs(c);
    if (!pairs.length) return null;
    pairs.sort((a, b) => a - b);
    const avg = pairs.reduce((n, x) => n + x, 0) / pairs.length;
    const med = pairs.length % 2 ? pairs[(pairs.length - 1) / 2] : (pairs[pairs.length / 2 - 1] + pairs[pairs.length / 2]) / 2;
    return { n: pairs.length, avg, med };
  }

  function reportState(f) {
    return f ? { l: 'بيشتغل', c: 'ok' } : { l: 'محتاج بيانات', c: 'grey' };
  }

  function scrReports(c, h) {
    let out = '';
    h.departments.forEach(d => {
      const reps = root.V5.reportsOf(d.id);
      if (!reps.length) {
        /* a department with no report must say so, not vanish from the list */
        out += '<div class="v5-sec">' + esc(d.name) + '<span class="ln"></span></div>' +
          '<div class="v5-note">مفيش تقرير متعرّف لقسم ' + esc(d.name) + ' لحد دلوقتي.</div>';
        return;
      }
      /* the counter says what it counts: a bare «3/5» at the far edge of a header is three fifths of
         nothing to the person reading it */
      /* the header counts by the same rule the rows print: a report counts as working only if it has a
         figure to print. Two counters for one idea is the defect, not the fix. */
      const readyN = reps.filter(r => !!reportFigure(r.id, c, h)).length;
      out += '<div class="v5-sec">' + esc(d.name) + '<span class="ln"></span><span class="n">' +
        readyN + ' من ' + reps.length + ' تمام</span></div>';
      out += '<div class="v5-rows">' + reps.map(r => {
        /* A ROW THAT SAYS SOMETHING. The catalogue listed a name and a promise — «بيشتغل» — and nothing else:
           no figure, no period, no idea what it would show. Each row now carries the number the report would
           print, the period it covers, and when it was counted. For a report that has no data, the row says
           what is missing by name instead of «محتاج بيانات» on its own. */
        const f = reportFigure(r.id, c, h);
        const sub = f ? (f.n + ' · ' + f.p) : ('محتاج: ' + r.sub.replace(/^محتاج\s*/, ''));
        return '<button class="v5-row" data-go="report:' + esc(r.id) + '"><span class="main">' +
          '<span class="t">' + esc(r.name) + '</span><span class="s">' + esc(sub) + '</span>' +
          pill(reportState(f)) + '</span></button>';
      }).join('') + '</div>';
    });
    /* ONE BADGE PER ROW, AND IT SAYS THE SAME THING THE LINE BESIDE IT SAYS. «تقرير العملاء المحتملين» carried a
       green «بيشتغل» next to «محتاج: الليدز اللي دخلت» — the row contradicted itself, so neither word could be
       trusted. The badge is now a function of the figure: a figure means working, no figure means it needs data,
       and there is no third word for a state that is really one of these two. */
    out += '<div class="v5-note">«بيشتغل» يعني الصف بيطبع رقم من صفوف موجودة. «محتاج بيانات» يعني مفيش مصدر لسه، والصف بيقول إيه الناقص.</div>';
    return out;
  }

  /* ---------- screen: one report ---------- */
  function scrReport(c, id, h) {
    const p = h.posts, l = h.late, m = h.money, w = h.waiting;
    if (id === 'posts') {
      let out = '<div class="v5-kpis">' +
        kpi('عناصر ' + U.fmtMonth(p.month), p.total, 'من خطة الشهر') +
        kpi('تمام', p.ready, 'تصميم وكابشن') +
        kpi('ناقص', p.short, '') +
        kpi('النهاردة', p.today, U.dayName(c.today)) +
        '</div>';
      out += '<div class="v5-sec">بالتقسيم<span class="ln"></span></div>';
      out += '<div class="v5-card"><div class="v5-bars">' + p.types.map(t => {
        const pct = t.total ? Math.round(t.ready / t.total * 100) : 0;
        return '<div class="v5-bar"><div class="hd"><span class="n">' + esc(t.label) + '</span>' +
          '<span class="v">' + t.ready + ' تمام من ' + t.total + '</span></div>' +
          '<div class="tr"><i class="ok" style="width:' + pct + '%"></i></div></div>';
      }).join('') + '</div></div>';
      out += '<div class="v5-sec">اللي جاي<span class="ln"></span></div>';
      out += '<div class="v5-rows">' + p.upcoming.map(x =>
        '<button class="v5-row" data-go="post:' + esc(x.item_id) + '"><span class="main">' +
        '<span class="t">' + esc(x.title) + '</span><span class="s">' + esc(U.fmtDay(x.publish_date)) + ' · ' +
        esc(root.V5.POST_TYPES[x.item_type] || '') + '</span>' +
        (U.cardReady(x) ? '<span class="v5-pill ok">تمام</span>' : '<span class="v5-pill warn">ناقص</span>') + '</span></button>').join('') + '</div>';
      out += srcNote('v_post_cards', 'publish_date, item_type, design_status, content_status, title, client_id');
      return out;
    }
    if (id === 'money') {
      let out = '<div class="v5-kpis">' +
        kpi('المتعاقد عليه', 0, '') + '</div>';
      out = '<div class="v5-card gold" style="text-align:center;padding:20px">' +
        '<div style="font-size:11.5px;color:var(--mut);margin-bottom:6px">' + esc(m.label) + '</div>' +
        (m.withFee.length
          ? '<div style="font-size:32px;font-weight:700;font-variant-numeric:tabular-nums">' + esc(money(m.total)) + '</div>' +
            '<div style="font-size:11.5px;color:var(--mut);margin-top:8px">' + m.withFee.length + ' عميل ليه رقم متعاقد عليه</div>'
          : '<div style="font-size:26px;font-weight:700;color:var(--gold)">بيتسجل</div>' +
            '<div style="font-size:11.5px;color:var(--mut);margin-top:8px">مفيش عميل متسجل عليه قيمة الاتفاق</div>') +
        '</div>';
      out += '<div class="v5-sec">كل عميل<span class="ln"></span></div>';
      out += '<div class="v5-rows">' + m.withFee.map(r =>
        '<div class="v5-row"><span class="main"><span class="t">' + esc(r.name) + '</span>' +
        '<span class="s">' + esc(CLIENT_ST[r.status] || '') + '</span></span><span class="end"><b>' + esc(money(r.fee)) + '</b></span></div>').join('') +
        (m.noFee ? '<div class="v5-row"><span class="main"><span class="t">' + m.noFee + ' عميل من غير رقم</span>' +
          '<span class="s">fee فاضي في clients</span></span></div>' : '') + '</div>';
      out += gapCard('ده المتعاقد عليه، مش المحصّل', esc(m.note));
      out += srcNote('clients', 'name, fee, status');
      return out;
    }
    if (id === 'late') return scrLate(c, h);
    if (id === 'deliv') return scrDeliv(c, h);
    if (id === 'replies') {
      let out = '<div class="v5-kpis">' + kpi('مستني منك', w.count, w.scope) +
        kpi('أقدم سؤال', w.oldest ? U.ago(w.oldest.minutes) : '—', w.oldest ? w.oldest.name : '') +
        kpi('متوسط الانتظار', w.count ? U.ago(Math.round(w.list.reduce((n, x) => n + x.minutes, 0) / w.count)) : '—', '') +
        kpi('بيانات', 0, 'asks') + '</div>';
      out += '<div class="v5-rows">' + (w.list.map(x =>
        '<div class="v5-row"><span class="main"><span class="t">' + esc(x.name) + '</span>' +
        '<span class="s">' + esc(x.text) + '</span></span><span class="end"><b>' + esc(U.ago(x.minutes)) + '</b></span></div>').join('')
        || '<div class="v5-row"><span class="main"><span class="t">مفيش حد مستني</span></span></div>') + '</div>';
      out += gapCard('وقت الرد بيتقاس دلوقتي من المحادثة',
        'أول رسالة من الموظف بعد آخر رسالة منك = سؤال واقف. الفرق بينهم هو وقت الرد. ده حقيقي النهاردة من <b>messages</b>. ' +
        'اللي مش موجود هو <b>asks</b>: سؤال بموضوع، بموعد اتفاق، وبإغلاق. من غيرها الرقم بيقيس الانتظار ومش بيقيس «رديت في الوقت ولا لأ».');
      out += srcNote('messages', 'who, ts, body, person_id — والـ asks المطلوب: asked_at, closed_at, sla_hours, topic');
      return out;
    }
    if (id === 'collect' || id === 'expenses' || id === 'sales' || id === 'media' || id === 'leads' || id === 'devwork') {
      const map = {
        collect:  ['التحصيل', 'clients', 'المستحق والمدفوع لكل عميل. النهاردة فيه <b>fee</b> بس، يعني المتعاقد عليه. مفيش فاتورة ولا دفعة.'],
        expenses: ['المصروفات', 'expenses', 'مفيش جدول مصاريف. المصروف الإعلامي بالذات مش بيتسجل في أي مكان.'],
        sales:    ['المبيعات', 'deals', 'الليدز موجودة، لكن الصفقة بمبلغها مش موجودة.'],
        media:    ['المصروف الإعلامي', 'campaigns', 'ميزانية الحملة ومصروفها محتاجين جدول campaigns.'],
        leads:    ['العملاء المحتملين', 'leads', 'الليدز بتتقرا. تحويلها لصفقة هو اللي مش متسجل.'],
        devwork:  ['شغل الإبداع', 'tasks + deliveries', 'نفس محرك المتأخرات مفلتر على القسم.']
      }[id];
      return gapCard(map[0] + ' — بيتسجل', 'المصدر المطلوب: <b>' + esc(map[1]) + '</b>. ' + map[2]);
    }
    return '<div class="v5-big-empty"><div class="t">تقرير مش معروف</div></div>';
  }
  /* A NOTE TO OURSELVES, NOT TO HIM. This printed «المصدر: v_post_cards · item_id, title, item_type,
     publish_date…» in the same weight as the real copy, on four screens, including the bottom of the
     plan item screen where everything above it is genuine product writing. A table name and a column
     list in the middle of a screen tells the person holding the phone that the product is held together
     with string. The information is genuinely useful when a number looks wrong, so it goes to the
     console where it costs nothing and where he will never see it. */
  function srcNote(table, cols) {
    try { console.debug('[v5 source] ' + table + ' · ' + cols); } catch (e) {}
    return '';
  }

  /* ---------- screen: post card ---------- */
  /* he reads on a phone and pastes into the platform app, so the caption block is the
     point of this screen: three platforms, one visible at a time, a real clipboard
     write per platform, and no caption offered for an item that has no image. */
  let capPick = 'instagram';
  let capTouched = false;
  let capFor = '';
  let v5ToastT = null;

  function v5toast(msg, ok) {
    const rootEl = document.getElementById('v5');
    if (!rootEl) return;
    let t = rootEl.querySelector('.v5-toast');
    if (!t) { t = document.createElement('div'); t.className = 'v5-toast'; rootEl.appendChild(t); }
    t.textContent = msg;
    t.classList.toggle('bad', !ok);
    t.classList.add('on');
    clearTimeout(v5ToastT);
    v5ToastT = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  /* The clipboard, in the order a phone actually behaves.
     A PWA installed to the home screen can have the async clipboard refused, and some
     Android builds hand back a rejected promise rather than throwing. So: the modern
     call, then a real textarea, then the contentEditable range that iOS needs, and if
     all three fail the text stays selectable and we say so instead of failing silently. */
  function fallbackTextarea(t) {
    try {
      const ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;' +
        'opacity:0.01;z-index:2147483647;-webkit-user-select:text;user-select:text';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { ta.setSelectionRange(0, t.length); } catch (e) {}
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }
  function fallbackRange(t) {
    try {
      const box = document.createElement('div');
      box.setAttribute('contenteditable', 'true');
      box.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;overflow:hidden;' +
        'opacity:0.01;z-index:2147483647';
      box.textContent = t;
      document.body.appendChild(box);
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(box);
      sel.removeAllRanges();
      sel.addRange(range);
      box.focus();
      const ok = document.execCommand('copy');
      sel.removeAllRanges();
      document.body.removeChild(box);
      return !!ok;
    } catch (e) { return false; }
  }
  function copyText(t) {
    const text = String(t == null ? '' : t);
    return new Promise(function (resolve) {
      let settled = false;
      const done = function (ok) { if (!settled) { settled = true; resolve(!!ok); } };
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () {
            done(fallbackTextarea(text) || fallbackRange(text));
          });
          return;
        }
      } catch (e) {}
      done(fallbackTextarea(text) || fallbackRange(text));
    });
  }

  /* ---------- send: hand the photo and the caption to the phone's share sheet ---------- */
  /* The app's own storage helpers live in a closure inside index.html, so nothing here may
     reach for them as globals: they are handed in at mount. A missing hook is a loud, named
     failure, not a silent one. */
  /* `presenceOf` was missing from this list, so `dotHTML` asked a key that did not exist, got null for everyone and
     every face in the app wore the same «unk» dot while the presence table was answering perfectly. The list is the
     contract: a helper the screens ask for has to be named here or it is never handed over. */
  const EXT = { db: null, pathOf: null, signedUrl: null, notes: null, portraitOf: null, openPerson: null, startConversation: null, askWork: null, roleOf: null, profiles: null, saveMedia: null, presenceOf: null, isAi: null, aiRoster: null, staffIds: null, openLeads: null };
  /* ===== TWO KINDS OF CONVERSATION, TWO TABS =====
     Talking to a colleague and asking an AI employee for work are different jobs. One screen with one list put them
     in the same rows, so «the employee is working» and «the employee is chatting» looked the same. */
  let chatsTab = 'team';
  /* ===== A MESSENGER LIST, NOT A DASHBOARD =====
     «لما أفتح صفحة المحادثات يفتح بيو آي يو آي إكس احترافي زي الواتساب.» What he was looking at was four big number
     boxes, a full-width yellow button and rounded cards — the furniture took the top half of the screen before the
     first conversation. The state below is the whole navigation now: one search field, four chips, flat rows. */
  /* his own digits: every number on this screen is read in Arabic-Indic, like the rest of the app */
  function arNum(n){ return String(n == null ? 0 : n).replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); }
  let chatsChip = 'all';     /* all | unread | team | bots */
  let chatsQuery = '';
  function safeDB() { try { if (EXT.db) return EXT.db(); return DB; } catch (e) { return null; } }
  function safeSB() { try { return SB; } catch (e) { return null; } }

  function pathOf(link, own) {
    try { if (EXT.pathOf) return EXT.pathOf(link, own); } catch (e) {}
    try { if (typeof delivPathOf === 'function') return delivPathOf(link, own); } catch (e) {}
    let raw = String(own || '').trim();
    if (!raw && link) { const m = String(link).match(/\/office-files\/([^?]+)/); if (m) raw = m[1]; }
    if (!raw) return '';
    try { raw = decodeURIComponent(raw); } catch (e) {}
    raw = raw.replace(/^\/+/, '');
    return /^[A-Za-z0-9._\/-]+$/.test(raw) ? raw : '';
  }

  /* a design can be a picture or a reel: the row's own mime is the truth, the extension is the fallback */
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
                 mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
  function mimeOf(name, fallback) {
    const ext = String(name || '').split('.').pop().toLowerCase();
    return MIME[ext] || fallback || 'application/octet-stream';
  }
  function kindOf(mime) {
    const m = String(mime || '');
    if (m.indexOf('image/') === 0) return 'image';
    if (m.indexOf('video/') === 0) return 'video';
    return 'other';
  }

  async function cardVisual(card) {
    const db = safeDB();
    const d = ((db && db.deliveries) || []).find(x => x && x.id === card.design_id);
    let link = d ? d.link : '', own = (d && d._file) ? d._file.path : '';
    let mime = (d && d._file) ? d._file.mime : '', name = (d && d._file) ? d._file.name : '';
    let path = pathOf(link, own);
    /* the card row itself can carry the file: reel 1 has its path here and no delivery row read */
    if (!path && card.current_file_path) path = String(card.current_file_path).replace(/^\/+/, '');
    if (!path) {
      const sb = safeSB();
      if (sb && card.design_id) {
        const r = await sb.from('deliveries').select('id,link,file_path,file_name,file_mime').eq('id', card.design_id).maybeSingle();
        if (r && r.data) {
          link = r.data.link || link; own = r.data.file_path || own;
          mime = r.data.file_mime || mime; name = r.data.file_name || name;
        }
        path = pathOf(link, own);
      }
    }
    const fname = name || card.current_file_name || (path ? path.split('/').pop() : '');
    /* the stored object decides first: a row whose name says mp4 but whose path is a png is a png */
    const extOf = s => String(s || '').split('?')[0].split('.').pop().toLowerCase();
    const byMime = mime || MIME[extOf(path)] || MIME[extOf(fname)] || 'application/octet-stream';
    /* every path this card can name: the delivery row's own file, the row's link, and the card's
       current_file_path. A stale row must not be the only thing we try. */
    const paths = [];
    [own, card.current_file_path, path].forEach(function(x){
      const q = x ? pathOf('', x) || String(x).replace(/^\/+/, '').split('?')[0] : '';
      if (q && paths.indexOf(q) === -1) paths.push(q);
    });
    if (path && paths.indexOf(path) === -1) paths.unshift(path);
    /* the display tries the small copy first; `path` stays the original so download and share still give the
       real file, at full quality, under its own name */
    let shown = paths;
    if (kindOf(byMime) === 'image' && paths.length){
      /* BOTH EXTENSIONS, IN THE ORDER THEY CAN EXIST: the browser that made the preview named it by what it could
         encode, so a phone that cannot write webp wrote .thumb.jpg. A refused one is remembered, not retried. */
      const prev = [];
      paths.forEach(function(pp){
        if (!pp || THUMB_MISS[pp]) return;
        prev.push(pp + '.thumb.webp');
        prev.push(pp + '.thumb.jpg');
      });
      if (prev.length) shown = prev.concat(paths);
    }
    return { path: path, paths: shown, name: fname, mime: byMime, kind: kindOf(byMime) };
  }

  function freshSignedUrl(path) {
    return new Promise(function (resolve, reject) {
      try { if (EXT.signedUrl) { resolve(EXT.signedUrl(path, 60)); return; } } catch (e) {}
      try { if (typeof delivSignedUrl === 'function') { resolve(delivSignedUrl(path, 60)); return; } } catch (e) {}
      const sb = safeSB();
      if (!sb) { reject(new Error('no storage client')); return; }
      sb.storage.from('office-files').createSignedUrl(path, 60)
        .then(function (r) { if (r.error) reject(r.error); else resolve(r.data.signedUrl); },
              function (e) { reject(e); });
    });
  }

  /* the bytes have to say image or video, not the file name and not the response header */
  async function sniffImage(blob) {
    try {
      const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      const at = i => b[i];
      if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4E && at(3) === 0x47) return 'image/png';
      if (at(0) === 0xFF && at(1) === 0xD8 && at(2) === 0xFF) return 'image/jpeg';
      if (at(0) === 0x47 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x38) return 'image/gif';
      if (at(0) === 0x52 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x46 &&
          at(8) === 0x57 && at(9) === 0x45 && at(10) === 0x42 && at(11) === 0x50) return 'image/webp';
      /* ISO base media (mp4/mov): a four byte box length then 'ftyp' */
      if (at(4) === 0x66 && at(5) === 0x74 && at(6) === 0x79 && at(7) === 0x70) return 'video/mp4';
      if (at(0) === 0x1A && at(1) === 0x45 && at(2) === 0xDF && at(3) === 0xA3) return 'video/webm';
    } catch (e) {}
    return '';
  }
  /* when the phone cannot share a file: save it and copy the words. Never send a link. */
  function saveAndCopy(blob, name, text) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    } catch (e) {}
    copyText(text).then(function (ok) {
      v5toast(ok ? 'اتحفظت الصورة واتنسخ الكابشن — الصقهم في واتساب'
                 : 'اتحفظت الصورة — انسخ الكابشن بإيدك', ok);
    });
  }
  /* the conversation panel belongs to the app: hand it the person and let it open their thread */
  /* the face the app already has for this person, or their initial when it has none.
     A placeholder face is worse than a letter: it says the app knows somebody it does not. */
  /* ===== WHO IS IN THE ROOM, ON THE FACE ITSELF =====
     The office knows: a heartbeat every 45 s, and a person is out of the room after two missed beats. That answer
     is asked for here, at the one place every face in v5 is drawn, so a blue dot means the same thing on the chat
     list, the team screen and a client card. A person the app cannot judge (no auth row, no read yet) gets no dot
     at all: a grey dot on someone who is actually there is a lie, and silence is not. */
  /* the same resolver the app uses: `brand.logoImg` is the uploaded OBJECT, `brand.logo` is a description.
     Reading the object as a URL is what left every client card with an empty logo box on the live build. */
  function logoOf(a){
    try {
      if (typeof root.__clientLogo === 'function'){ const v = root.__clientLogo(a); if (v) return v; }
    } catch (e) {}
    try {
      if (!a) return '';
      const b = a.brand || {}, li = b.logoImg;
      const img = v => typeof v === 'string' && /^(data:image\/|https?:\/\/|\/\/|blob:)/.test(v.trim());
      if (li && typeof li === 'object'){ if (img(li.dataUrl)) return li.dataUrl.trim(); if (img(li.url)) return li.url.trim(); }
      if (img(li)) return li.trim();
      const c = [b.logoUrl, b.logo_url, a.logo, a.logoUrl, a.logo_url];
      for (let i = 0; i < c.length; i++) if (img(c[i])) return c[i].trim();
    } catch (e) {}
    return '';
  }
  /* AN AI EMPLOYEE IS NOT ONLINE OR OFFLINE, IT IS STAFF THAT NEVER LEAVES. A blue dot beside it means nothing,
     and it costs the blue dot its meaning beside a real person. It gets a tag instead — and the tag sits next to
     the name, where a reader looks for who this is. */
  /* one pager for the v5 lists, kept in memory for this session only */
  const V5_SHOWN = {};
  function v5Shown(key){ const n = V5_SHOWN[key]; return (n && n > 0) ? n : 30; }
  function v5MoreHTML(key, left){
    if (!(left > 0)) return '';
    return '<button class="v5-more" data-v5more="' + esc(key) + '">وريهم كمان · فاضل ' + left + '</button>';
  }
  function isAi(pid){
    try { return !!(EXT.isAi && pid && EXT.isAi(pid)); } catch(e){ return false; }
  }
  function aiTag(pid){
    return isAi(pid) ? '<span class="v5-ai">AI</span>' : '';
  }
  function dotHTML(p){
    try { if (p && isAi(p.id)) return ''; } catch(e){}
    let on = null;
    try { if (EXT.presenceOf && p && p.id) on = EXT.presenceOf(p.id); } catch(e){ on = null; }
    /* «مش عارف» gets a faint dot of its own. Leaving it blank made an unknown state look like a missing feature,
       and he read it as «النظام مش عارف مين أونلاين» — which was true, but silent. A pale ring says the same
       thing without claiming anyone is offline. */
    if (on === null || on === undefined) return '<i class="v5-dot unk" aria-label="مش معروف"></i>';
    return '<i class="v5-dot ' + (on ? 'on' : 'off') + '" aria-label="' + (on ? 'متصل' : 'مش متصل') + '"></i>';
  }
  function avatarHTML(p){
    let src = '';
    try { if (EXT.portraitOf && p) src = EXT.portraitOf(p) || ''; } catch (e) {}
    if (!src && p) src = p.portrait || p.photo || '';
    const inner = src
      ? '<span class="av" style="background-image:url(\'' + esc(src) + '\');background-size:cover;background-position:center 28%;background-repeat:no-repeat"></span>'
      : '<span class="av">' + esc(((p && p.name) || '?').trim().charAt(0)) + '</span>';
    return '<span class="v5-avw">' + inner + dotHTML(p) + '</span>';
  }
  /* A person row opens their conversation through the app's own opener, handed in at mount.
     The opener used to be looked for on window, where it is not: the app keeps it inside its own
     script's scope, so every tap fell through to the toast and no chat ever opened. A missing opener
     is now a rendering decision, not a dead end: no opener, no tap. */
  function personOpener(){
    if (EXT.openPerson) return EXT.openPerson;
    try { if (typeof window !== 'undefined' && typeof window.openConvo === 'function') return window.openConvo; } catch (e) {}
    return null;
  }
  function canOpenPerson(){ return !!personOpener(); }
  function openPerson(id) {
    if (!id) return;
    const f = personOpener();
    if (f) { try { f(id); return; } catch (e) {} }
    v5toast('المحادثة مش موصولة في النسخة دي', false);
  }
  /* a person row is a button only when tapping it can actually go somewhere */
  function seatHTML(id, inner){
    if (!canOpenPerson()) return '<div class="v5-seat" style="cursor:default">' + inner + '</div>';
    return '<button class="v5-seat" data-person="' + esc(id) + '">' + inner + '</button>';
  }
  function fileNameOf(card, path) {
    return String(card.current_file_name || path.split('/').pop() || ('design-' + card.item_id)).replace(/[^\w.\-]+/g, '-');
  }

  /* the design itself: the card is for judging the picture, not for reading a status word */
  function shotRatio(card) {
    const m = /(\d+)\s*[×x]\s*(\d+)/.exec(String(card.size_label || ''));
    if (m && +m[1] > 0 && +m[2] > 0) return (+m[1]) + '/' + (+m[2]);
    return '4/5';
  }

  /* ---------- the notes on an item ----------
     The app reads them (its notes table, its RLS) and hands them back; this only draws them. */
  const REF_RE = /\n?\[\[ref:(office-files\/[^\]]+)\]\]\s*$/;
  function noteRef(text){
    const m = REF_RE.exec(String(text || ''));
    if (!m) return { body: String(text || ''), path: '' };
    return { body: String(text || '').replace(REF_RE, ''), path: m[1].replace(/^office-files\//, '') };
  }
  /* a note names a person, not an enum: resolve the id against the same people list the
     النهاردة rows use, and if it will not resolve say a role in Arabic — never 'employee' */
  const CLIENT_ST = { active: 'شغال', paused: 'واقف', done: 'خلص', churned: 'مش معانا', lead: 'لسه عميل محتمل' };
  const DEC_AR = { approved: 'اتعتمد', changes: 'مطلوب تعديل', rejected: 'مرفوض', pending: 'مستنية قرار' };
  const ROLE_AR = { manager: 'المدير', employee: 'فريق مجال', staff: 'فريق مجال', designer: 'التصميم',
                    copywriter: 'الكابتن', system: 'النظام', bot: 'النظام', agency: 'مجال' };
  function personName(id){
    if (!id) return '';
    const db = safeDB();
    const p = ((db && db.people) || []).find(x => x && (x.id === id || x.person_id === id));
    return p ? String(p.name || p.display_name || '').trim() : '';
  }
  /* A NOTE NAMES THE PERSON WHO WROTE IT. A role is not a person: «فريق مجال» next to a note reads as the
     system talking, which is the defect he reported. So the order is: the name on the row, then the person
     that row points at, then - and only then - an honest statement that the row does not say who wrote it.
     A client or his own note still reads «إنت», because that is a person he knows. */
  /* THE ENUMS THAT WERE LEAKING AS NAMES. The notes row can carry the kind in author_name ('employee'),
     and printing that put a database word where a colleague's name belongs. A name is a name: if the value
     is one of these, it is not a person and it is never shown. */
  const ENUM_KINDS = { employee: 1, manager: 1, user: 1, owner: 1, client: 1, system: 1, bot: 1, staff: 1,
                       agency: 1, designer: 1, copywriter: 1, admin: 1, superadmin: 1, null: 1, undefined: 1 };
  const isEnum = v => !!ENUM_KINDS[String(v || '').trim().toLowerCase()];
  /* the profile rows the app already loads: id -> display name -> the employee it is linked to, which is
     the same chain the chat uses to turn a message into a person */
  function profileOf(id){
    if (!id) return null;
    let list = [];
    try { if (EXT.profiles) list = EXT.profiles() || []; } catch (e) { list = []; }
    if (!list.length){ const db = safeDB(); list = (db && (db.profiles || db.users)) || []; }
    for (let i = 0; i < list.length; i++){
      const x = list[i];
      if (x && (x.id === id || x.user_id === id || x.profile_id === id)) return x;
    }
    return null;
  }
  function noteWho(n){
    /* 1. the name written on the row itself, unless what is written there is an enum */
    const raw = String(n.author_name || '').trim();
    if (raw && !isEnum(raw)) return raw;
    /* 2. any id on the row that names a person in the office */
    const ids = [n.author_person_id, n.author_employee_id, n.employee_id, n.person_id, n.author_id, n.author_profile_id, n.profile_id, n.user_id, n.created_by, n.by];
    for (let i = 0; i < ids.length; i++){ const nm = personName(ids[i]); if (nm) return nm; }
    /* 3. the profile row that id names: its own display name, then the employee it is linked to */
    for (let i = 0; i < ids.length; i++){
      const pr = profileOf(ids[i]);
      if (!pr) continue;
      const dn = String(pr.name || pr.display_name || '').trim();
      if (dn && !isEnum(dn)) return dn;
      const nm2 = personName(pr.personId || pr.person_id || pr.employee_id);
      if (nm2) return nm2;
      if (pr.username && !isEnum(pr.username)) return String(pr.username);
    }
    /* 4. his own note */
    const k = String(n.author_kind || '').trim().toLowerCase();
    if (k === 'user' || k === 'owner' || k === 'client') return 'إنت';
    /* 5. never a database word: say plainly that the row does not name the person */
    if (k === 'employee' || k === 'staff') return 'موظف من الفريق — الاسم مش متسجل على الملاحظة';
    const role = ROLE_AR[k];
    if (role) return role + ' — الاسم مش متسجل على الملاحظة';
    return 'مش متسجل مين كتبها';
  }
  function noteIsMine(n){
    const k = String(n.author_kind || '');
    return k === 'user' || k === 'owner' || k === 'client' || n.author_name === 'إنت';
  }
  function noteWhen(n){
    const t = n.created_at || n.ts || n.at || '';
    if (!t) return '';
    const s = String(t), d = s.slice(0, 10).split('-'), hm = s.slice(11, 16);
    if (d.length === 3 && d[0].length === 4 && hm) return d[2] + '/' + d[1] + ' · ' + hm;
    return s.slice(0, 16);
  }
  function noteParent(n){
    const keys = ['reply_to', 'reply_to_id', 'parent_id', 'in_reply_to', 'answers'];
    for (let i = 0; i < keys.length; i++){ const v = n[keys[i]]; if (v) return String(v); }
    return '';
  }
  function noteHTML(n, urls){
    const nr = noteRef(n.body || '');
    const u = nr.path ? (urls[nr.path] || '') : '';
    return '<div class="v5-note-row' + (noteIsMine(n) ? ' mine' : '') + '">' +
      '<div class="v5-note-meta">' + (noteIsMine(n) ? '<span class="v5-who-mine">إنت</span>'
        : '<b>' + esc(noteWho(n)) + '</b>') +
      (noteWhen(n) ? ' · ' + esc(noteWhen(n)) : '') + '</div>' +
      '<div class="v5-note-body">' + esc(nr.body).replace(/\n/g, '<br>') + '</div>' +
      (u ? '<img class="v5-note-ref" src="' + esc(u) + '" alt="المرجع" data-note-ref="' + esc(nr.path) + '">' : '') +
      '</div>';
  }
  function notesInner(card){
    const st = NOTES[card.item_id];
    if (!st || st.state === 'loading') return '<div class="v5-sec">الملاحظات<span class="ln"></span></div>' +
      '<div class="v5-card"><div class="v5-note-empty">بيحمّل الملاحظات…</div></div>';
    if (st.state === 'err') return '<div class="v5-sec">الملاحظات<span class="ln"></span></div>' +
      '<div class="v5-card"><div class="v5-note-empty bad">الملاحظات مش مقروءة دلوقتي — ' + esc(st.msg || 'الصلاحية مش مفتوحة') + '</div></div>';
    if (!st.rows.length) return '';
    const byParent = {};
    st.rows.forEach(n => { const p = noteParent(n); if (p) (byParent[p] = byParent[p] || []).push(n); });
    const tops = st.rows.filter(n => !noteParent(n) || !st.rows.some(x => String(x.id) === noteParent(n)));
    return '<div class="v5-sec">الملاحظات<span class="ln"></span><span class="n">' + st.rows.length + '</span></div>' +
      '<div class="v5-card v5-notes">' + tops.map(n => {
        const kids = byParent[String(n.id)] || [];
        return '<div class="v5-note-thread">' + noteHTML(n, st.urls || {}) +
          (kids.length ? '<div class="v5-note-kids">' + kids.map(k => noteHTML(k, st.urls || {})).join('') + '</div>' : '') + '</div>';
      }).join('') + '</div>';
  }

  /* the notes arrive after the card is drawn: paint them into their own slot, never re-render the
     whole screen, because a full render would throw away an image or a share already in flight */
  function paintNotes(card){
    const slot = document.querySelector('[data-notes-for="' + card.item_id + '"]');
    if (slot) slot.innerHTML = notesInner(card);
  }
  function notesBlock(card){
    return '<div class="v5-notes-slot" data-notes-for="' + esc(card.item_id) + '">' + notesInner(card) + '</div>';
  }

  const NOTES = {};
  function loadNotes(card){
    const id = card.item_id;
    if (NOTES[id]) return;
    NOTES[id] = { state: 'loading', rows: [], urls: {} };
    if (!EXT.notes) return;
    EXT.notes(card).then(function(res){
      if (!res || !res.ok){ NOTES[id] = { state: 'err', rows: [], urls: {}, msg: (res && res.msg) || '' }; }
      else NOTES[id] = { state: 'ok', rows: (res.rows || []), urls: {} };
      paintNotes(card);
      (NOTES[id].rows || []).forEach(function(n){
        const p = noteRef(n.body || '').path;
        if (!p) return;
        freshSignedUrl(p).then(function(u){ NOTES[id].urls[p] = u; paintNotes(card); }, function(){});
      });
    }, function(e){
      NOTES[id] = { state: 'err', rows: [], urls: {}, msg: (e && e.message) || '' };
      paintNotes(card);
    });
  }

  function countHTML(cap) {
    return '<span class="v5-count' + (cap.over ? ' over' : '') + '">' + num(cap.count) +
      (cap.limit ? ' / ' + num(cap.limit) : '') + '</span>';
  }

  function scrPost(c, id, h) {
    const card = c.cards.find(x => x.item_id === id);
    if (!card) return '<div class="v5-big-empty"><div class="t">العنصر مش موجود</div></div>';
    const deliv = root.V5.delivFor(c, card);
    const lad = root.V5.ladder(card, deliv);
    const img = root.V5.hasImage(card);
    const caps = root.V5.captionsOf(card);
    const keys = root.V5.PLATFORMS.map(p => p.k).filter(k => caps[k]);
    /* a platform pick belongs to the card it was made on: the next card opens on its own first platform */
    if (capFor !== card.item_id) { capFor = card.item_id; capTouched = false; }
    if (!capTouched && keys.length && !caps[capPick]) capPick = keys[0];

    let out = '<div class="v5-card">' +
      '<div style="display:flex;gap:10px;align-items:flex-start">' +
        '<span class="v5-ptype">' + esc(root.V5.POST_TYPES[card.item_type] || 'عنصر') + '</span>' +
        '<div style="flex:1;min-width:0"><div style="font-size:15.5px;font-weight:700;line-height:1.45">' +
        esc(card.title || '') + '</div><div style="font-size:11.5px;color:var(--mut);margin-top:3px">' +
        esc(U.dayName(card.publish_date)) + ' ' + esc(U.fmtDay(card.publish_date)) + ' · ' +
        esc(acct(c, card.client_id)) + '</div></div></div>' + ladderHTML(lad) + '</div>';

    /* the image first: nothing is delivered without one, so nothing else can look ready */
    if (img) {
      /* THE DOWNLOAD SITS BESIDE THE DESIGN, NOT ON IT. This screen is where he opens a client's post and sends
         the file on, and it was the one place the button never reached: it drew its own shot instead of the
         office's card, so the button the chat and the delivery cards got in ١٩٥ was missing here entirely. */
      out += '<div class="v5-shot-wrap">' +
        '<div class="v5-shot" data-shot="' + esc(card.item_id) + '" style="aspect-ratio:' + shotRatio(card) + '">' +
        '<span class="v5-shot-msg">بيحمّل التصميم…</span></div>' +
        /* the way back to the person who made it: only when the row names one, because a button that opens the
           wrong conversation is worse than no button */
        ((card.person_id || card.personId) ? '<button class="v5-dl" data-v5chat="' + esc(card.person_id || card.personId) + '">الشات</button>' : '') +
        '<button class="v5-dl" data-v5dl="' + esc(card.item_id) + '" data-lbl="تحميل" ' +
        'aria-label="نزّل الملف على الموبايل">تحميل</button></div>';
    } else {
      out += '<div class="v5-blocker"><div class="hd">مفيش صورة — العنصر مش هينشر</div>' +
        '<div class="tx">مفيش تصميم على العنصر ده. مهما كان الكابشن مكتوب، مفيش حاجة بتتسلم من غير صورة، ' +
        'والنسخ مقفول لحد ما التصميم يتعمل.</div></div>';
    }
    {
      const st = card.design_status === 'ready' ? '<span class="v5-pill ok">تمام</span>'
        : card.design_status ? '<span class="v5-pill warn">' + esc(card.design_status) + '</span>'
        : '<span class="v5-pill grey">مسودة</span>';
      out += '<div class="v5-card"><div class="v5-sec" style="margin:0 0 9px">التصميم<span class="ln"></span>' + st + '</div>' +
        (card.current_file_name
          ? '<div style="font-size:12px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
            esc(card.current_file_name) + (card.version_count ? ' · نسخة ' + num(card.version_count) : '') + '</div>'
          : '<div style="font-size:12px;color:var(--mut2)">الملف مش متسجل على العنصر</div>') +
        '</div>';
    }

    /* the captions */
    out += '<div class="v5-card"><div class="v5-sec" style="margin:0 0 10px">الكابشنات<span class="ln"></span>' +
      '<span class="n">' + keys.length + ' من 3</span></div>';
    if (!keys.length) {
      out += gapCard('الكابشنات الثلاثة لسه ما اتكتبتش',
        'المطلوب كابشن لكل منصة: فيسبوك، إنستجرام، تيك توك — طول مختلف وصياغة مختلفة وهاشتاج جوه النص.');
      if (card.caption) {
        out += '<div class="v5-sec" style="margin:14px 0 8px">الكابشن الحالي<span class="ln"></span>' +
          '<span class="n">نسخة واحدة</span></div>' +
          '<div class="v5-cap-tx">' + esc(card.caption) + '</div>' +
          '<div class="v5-cap-foot">' + countHTML({ count: root.V5.countFor('instagram', card.caption), limit: 2200, over: false }) +
          '<button class="v5-copy" data-copy="legacy"' + (img ? '' : ' disabled') + '>نسخ</button></div>';
      }
    } else {
      /* every platform is shown, written or not: which of the three are still missing is
         information he needs at a glance, not an error to hide */
      out += '<div class="v5-seg">' + root.V5.PLATFORMS.map(p => {
        const has = !!caps[p.k];
        return '<button class="' + (p.k === capPick ? 'on' : '') + (has ? '' : ' miss') +
          '" data-cap="' + p.k + '">' + esc(p.l) +
          '<span class="n">' + (has ? '' : 'لسه') + '</span></button>';
      }).join('') + '</div>';
      const cap = caps[capPick];
      if (!cap) {
        const p = root.V5.PLATFORM[capPick] || { l: '' };
        out += '<div class="v5-cap-empty">' +
          '<div class="t">كابشن ' + esc(p.l) + ' لسه ما اتكتبش</div>' +
          '<div class="s">' + (keys.length === 1 ? 'المكتوب واحد من تلاتة.' : 'المكتوب ' + keys.length + ' من تلاتة.') +
          ' الكابشن هنا بيبقى ليه طول وصياغة وهاشتاج مختلفين عن الباقي، مش نسخة من واحد منهم.</div></div>' +
          '<div class="v5-cap-foot"><span class="v5-count">—</span>' +
          '<button class="v5-copy" disabled>نسخ الكابشن</button></div>';
      }
      if (cap) {
        out += '<div class="v5-cap-tx">' + esc(cap.text) + '</div>' +
          '<div class="v5-cap-foot">' + countHTML(cap) +
          '<span style="font-size:11px;color:var(--mut2)">' +
          (cap.platform === 'tiktok' ? 'العدّ بوحدات UTF-16' : '') + '</span>' +
          '<button class="v5-copy ghost" data-copy="' + cap.platform + '"' + (img ? '' : ' disabled') + '>نسخ</button>' +
          '<button class="v5-copy" data-send="' + cap.platform + '"' + (img ? '' : ' disabled') + '>ابعت</button></div>';
        if (cap.over) out += '<div style="font-size:11.5px;color:#f0857b;margin-top:7px">أطول من حد المنصة</div>';
        if (cap.hashtags.length) out += '<div style="font-size:11.5px;color:var(--mut2);margin-top:7px">' +
          cap.hashtags.length + ' هاشتاج</div>';
      }
    }
    if (!img) out += '<div style="font-size:11.5px;color:var(--mut2);margin-top:10px">النسخ مقفول لحد ما الصورة تتعمل.</div>';
    out += '</div>';

    loadNotes(card);
    out += notesBlock(card);

    out += '<div class="v5-card"><div style="display:flex;align-items:center;gap:8px">' +
      '<span style="flex:1;font-size:12px;color:var(--mut)">' +
      esc(card.review_decision ? 'المراجعة: ' + (DEC_AR[card.review_decision] || 'مسجلة') : 'لسه ما اتراجعش') + '</span>' +
      (deliv && root.V5.DELIV_ST[deliv.status] ? '<span class="v5-pill grey">' + esc(root.V5.DELIV_ST[deliv.status]) + '</span>' : '') +
      '</div></div>';
    out += srcNote('v_post_cards', 'item_id, title, item_type, publish_date, design_id, design_status, ' +
      'current_file_name, captions{facebook,instagram,tiktok}');
    return out;
  }

  /* ---------- shell ---------- */
  /* ===== FIVE, IN THE ORDER THEY ARE USED =====
     Six tabs, two of which he opens once a week, and the one he opens all day (the leads) was not among them.
     The bar is now the working day: the room, the conversations, the leads, the deliveries, today. «المكاتب» and
     «التقارير» did not disappear — they live in the drawer, where the weekly things belong. */
  /* every seat the shell can draw; which five an account gets comes from the role table in the app */
  const SEATS_ALL = [
    { k: 'home',   l: 'المكتب',    ic: '⌂' },
    { k: 'tasks',  l: 'المهام',    ic: '✓' },
    { k: 'scene',  l: 'المكتب',    ic: '⌂' },
    { k: 'chats',  l: 'المحادثات', ic: '✉' },
    { k: 'leads',  l: 'الليدز',    ic: '★' },
    { k: 'posts',  l: 'البوستات',  ic: '✎' },
    { k: 'deliv',  l: 'التسليمات', ic: '⇪' },
    { k: 'money',  l: 'الحسابات',  ic: '▤' },
    { k: 'today',  l: 'النهاردة',  ic: '☀' },
    { k: 'groups', l: 'الجروبات',  ic: '◫' },
    { k: 'team',   l: 'الفريق',    ic: '⚇' }
  ];
  /* ===== THE BOTTOM BAR IS THE ACCOUNT'S OWN FIVE =====
     The same shell drew the same five seats for everybody, so a role with no deliveries still had a delivery tab that
     opened on nothing. The list now comes from the role table, in the order the approved screens show, with a label
     the role names itself («المراجعة» instead of «البوستات» for منة). No list, or no answer yet: the old five. */
  function seatsNow(canOpenRoute){
    /* ===== شريط واحد للكل (قرار ٢٢:٤١) =====
       الرسمين المعتمدين اختلفوا على الشريط، والقرار: الأربعة الجديدة لكل الحسابات.
       المهام والتسليمات مش بتختفي — بقت في قايمة ☰ باسمها، وده اللي بيتقال في التقرير. */
    /* ===== الشريط القديم رجع (محمد، ٢٣:٠٩) =====
       من الشمال لليمين زي ما بعت: المكتب · المحادثات · الليدز · التسليمات · النهاردة.
       مقيس على ٣٦٠: أول عنصر في الـDOM بيقعد أقصى اليمين (المكتب كان x=287 والتاني 218)، فالترتيب
       هنا معكوس عن الصورة: النهاردة أول الليستة = أقصى اليمين، والمكتب آخرها = أقصى الشمال. */
    var seats = ['today', 'deliv', 'leads', 'chats', 'scene']
      .map(function(k){ return SEATS_ALL.filter(function(x){ return x.k === k; })[0]; })
      .filter(Boolean);
    /* `routeOpen` reads the app's existing ROUTE_CAP and capOk. Without that check being available yet, keep the
       lead tab visible; the app's capsChrome applies the same capability when the signed-in profile is ready. */
    if (typeof canOpenRoute !== 'function') return seats;
    return seats.filter(function(x){
      if (x.k !== 'leads') return true;
      try { return !!canOpenRoute('leads'); } catch(e){ return true; }
    });
  }
  function seatsNowOld(){
    let t = null;
    try { t = EXT.tabs ? EXT.tabs() : null; } catch(e){ t = null; }
    /* ===== (ب): المكتب والمحادثات دايماً، والتسليمات والمهام حسب صلاحية الدور ===== */
    if (!t || !t.length){
      const base = ['home'];
      if (!EXT.capOk || EXT.capOk({ cap: 'deliveries' })) base.push('deliv');
      if (!EXT.capOk || EXT.capOk({ cap: 'tasks' })) base.push('tasks');
      base.push('chats');
      return base.map(function(k){ return SEATS_ALL.filter(function(x){ return x.k === k; })[0]; }).filter(Boolean);
    }
    const out = [];
    for (let i = 0; i < t.length; i++){
      const item = t[i];
      const k = Array.isArray(item) ? String(item[0]) : String(item);
      const lab = Array.isArray(item) ? String(item[1] || '') : '';
      const base = SEATS_ALL.filter(function(x){ return x.k === k; })[0];
      if (base) out.push(lab ? { k: base.k, l: lab, ic: base.ic } : base);
    }
    return out.length ? out : SEATS_ALL.filter(function(x){ return x.k !== 'posts' && x.k !== 'money'; });
  }

  function build(o) {
    /* the role's key travels with the context: it decides which four figures the strip asks for */
    const c = root.V5.ctx(Object.assign({}, o, { roleKey: (EXT.roleKey ? (function(){ try { return EXT.roleKey(); } catch(e){ return ''; } })() : '') }));
    const h = {
      posts: root.V5.posts(c), deliveries: root.V5.deliveries(c), late: root.V5.late(c),
      waiting: root.V5.waiting(c), money: root.V5.money(c), departments: root.V5.departments(c),
      chats: root.V5.chats(c)
    };
    h.home = root.V5.home(c);
    return { c: c, h: h };
  }

  function mount(opts) {
    /* the first real paint takes the page's skeleton away */
    try { var _sk1 = document.getElementById('boot-sk'); if (_sk1) _sk1.remove(); } catch(e){}
    const o = opts || {};
    /* the app hands its own helpers in: they are closure-scoped on its side, not globals */
    EXT.db = typeof o.DB === 'function' ? o.DB : function () { return o.DB; };
    EXT.pathOf = typeof o.pathOf === 'function' ? o.pathOf : null;
    EXT.signedUrl = typeof o.signedUrl === 'function' ? o.signedUrl : null;
    EXT.notes = typeof o.notes === 'function' ? o.notes : null;
    EXT.portraitOf = typeof o.portraitOf === 'function' ? o.portraitOf : null;
    EXT.openPerson = typeof o.openPerson === 'function' ? o.openPerson : null;
    EXT.startConversation = typeof o.startConversation === 'function' ? o.startConversation : null;
    EXT.askWork = typeof o.askWork === 'function' ? o.askWork : null;
    /* ===== الصفر قبل القراءة كذبة =====
       The app has handed `chatsReady` in since the counters were added and nothing in here ever read it: before the
       first read the four numbers were a confident 0, which says «مفيش حاجة ناقصة» about a list nobody had looked
       at. It is read now, and until it answers the counters say «—». */
    EXT.chatsReady = typeof o.chatsReady === 'function' ? o.chatsReady : null;
    EXT.roleOf = typeof o.roleOf === 'function' ? o.roleOf : null;
    EXT.profiles = typeof o.profiles === 'function' ? o.profiles : null;
    EXT.saveMedia = typeof o.saveMedia === 'function' ? o.saveMedia : null;
    EXT.presenceOf = typeof o.presenceOf === 'function' ? o.presenceOf : null;
    EXT.isAi = typeof o.isAi === 'function' ? o.isAi : null;
    EXT.aiRoster = typeof o.aiRoster === 'function' ? o.aiRoster : null;
    /* staffIds was handed in by the app and dropped here: EXT had no such field, so the staff tab never narrowed */
    EXT.staffIds = typeof o.staffIds === 'function' ? o.staffIds : null;
    /* the role gates, handed in by the app: which routes this account may open, and whether it may write in an area */
    EXT.tabs = typeof o.tabs === 'function' ? o.tabs : null;
    EXT.roleKey = typeof o.roleKey === 'function' ? o.roleKey : null;
    EXT.capOk = typeof o.capOk === 'function' ? o.capOk : null;
    EXT.canWrite = typeof o.canWrite === 'function' ? o.canWrite : null;
    /* ===== «الليدز» IN THE BAR DID NOTHING =====
       The office handed `openLeads` in at mount and this side never copied it: EXT had no such field, so the
       handler's `if (EXT.openLeads)` was false and the tap was swallowed without a sound. His words: «كلمة ليدز
       اللي في النص، لما بدوس عليها ما بتفتحش صفحة الليدز، ما بتعملش أي حاجة». Same shape as the staffIds bug
       above — a helper passed in, dropped on the floor here. */
    EXT.openLeads = typeof o.openLeads === 'function' ? o.openLeads : null;
    /* ===== الحاجتين اللي الشاشات بتناديهم ومكانوش موصولين =====
       التطبيق بيسلّم openSection وassistOpen في الكائن اللي بيبعته للشل، والقايمة البيضاء هنا مكانتش
       بتنقلهم. فكل بند في شيت الإعدادات كان بينادي EXT.openSection = undefined، يرمي، يتلقط في
       الـtry، ويرجع false — فيقفل الشيت ويسيبه على نفس الصفحة. ده كان سبب «كل بند مابيعملش حاجة». */
    EXT.openSection = typeof o.openSection === 'function' ? o.openSection : null;
    EXT.closeLayers = typeof o.closeLayers === 'function' ? o.closeLayers : null;
    EXT.assistOpen = typeof o.assistOpen === 'function' ? o.assistOpen : null;
    EXT.render = null;
    /* the app replaces its DB object on every load, so the data comes through getters */
    const getDB = typeof o.DB === 'function' ? o.DB : function () { return o.DB; };
    const getCards = typeof o.cards === 'function' ? o.cards : function () { return o.cards; };
    const getMe = typeof o.me === 'function' ? o.me : function () { return o.me; };
    const snap = function () { return Object.assign({}, o, { DB: getDB(), cards: getCards(), me: getMe() }); };
    let built = build(snap());
    let c = built.c, h = built.h;
    document.body.classList.add('v5-on');

    let el = document.getElementById('v5');
    if (!el) { el = document.createElement('div'); el.id = 'v5'; document.body.appendChild(el); }
    let route = o.route || 'scene';

    function topFor(r) {
      const [k, id] = r.split(':');
      const base = T[k] || T.scene;
      let t = base.t, sub = base.sub || '';
      if (k === 'dept') { const d = h.departments.find(x => x.id === id); t = d ? d.name : 'قسم'; sub = d ? d.seats.length + ' في الفريق' : ''; }
      if (k === 'managers') { t = 'المديرين'; sub = h.departments.length + ' أقسام'; }
      if (k === 'report') {
        const rp = root.V5.DEPT_REPORTS.find(x => x.id === id);
        t = rp ? rp.name : 'تقرير'; sub = rp ? rp.sub : '';
      }
      if (k === 'post') {
        const cd = c.cards.find(x => x.item_id === id);
        t = cd ? (root.V5.POST_TYPES[cd.item_type] || 'عنصر') : 'عنصر';
        sub = cd ? U.dayName(cd.publish_date) + ' ' + U.fmtDay(cd.publish_date) : '';
      }
      if (k === 'dlvc') {
        const a = (c.accounts || []).find(x => String(x.id) === String(id)) || null;
        t = a ? String(a.name || id) : 'تسليمات العميل';
        const bb = dlvEntries(c, id);
        sub = bb.late.length ? (bb.late.length + ' متأخر · ' + bb.sent.length + ' اتسلّم') : (bb.sent.length + ' اتسلّم · ' + bb.rest.length + ' لسه');
      }
      if (k === 'team') { t = 'الفريق'; sub = ''; }
      if (k === 'home') { t = 'المكتب'; sub = ''; }
      if (k === 'online') { t = 'أون لاين دلوقتي'; sub = ''; }
      if (k === 'waiting') { t = 'مستنيين ردك'; sub = ''; }
      if (k === 'agents') { t = 'الفريق الذكي'; sub = ''; }
      if (k === 'groups') { t = 'الجروبات'; sub = ''; }
      if (k === 'scene') { t = (o.agency && o.agency.name) || 'مجال'; sub = U.dayName(c.today) + ' ' + U.fmtDay(c.today); }
      return { t, sub, scene: !!base.scene };
    }

    function body(r) {
      const [k, id] = r.split(':');
      if (k === 'today') return scrToday(c, h);
      if (k === 'deliv') return scrDeliv(c, h);
      if (k === 'dlvc') return scrDelivClient(c, h, id);
      if (k === 'library') return scrLibrary(c, h);
      if (k === 'results') return scrResults(c, h);
      if (k === 'late') return scrLate(c, h);
      if (k === 'depts') return scrDepts(c, h);
      if (k === 'dept') return scrDept(c, id, h);
      if (k === 'managers') return scrManagers(c, h);
      if (k === 'reports') return scrReports(c, h);
      /* ===== المحادثات = صفحة الكروت (محمد، ٢٣:١٢) =====
         التاب بيفتح الكروت (الفريق · الفريق الذكي · الجروبات)، ومن الكارت بندخل ليستة القسم نفسه.
         ليستة المحادثات القديمة (scrChats) فضلت موجودة كدالة، بس مش هي اللي بتترسم على التاب. */
      if (k === 'chats') return scrHome(c, h);
      if (k === 'team') return scrTeam(c, h);
      if (k === 'home') return scrHome(c, h);
      if (k === 'online' || k === 'waiting' || k === 'agents' || k === 'groups') return scrList(c, h, k);
      if (k === 'report') return scrReport(c, id, h);
      if (k === 'post') return scrPost(c, id, h);
      return '';
    }

    function safeBody(r) {
      try { return body(r); }
      catch (e) {
        if (root.console) console.error('[v5]', r, e);
        return '<div class="v5-big-empty"><div class="ic">!</div><div class="t">الشاشة ما اشتغلتش</div>' +
          '<div class="s">' + esc(String(e && e.message || e)) + '</div></div>';
      }
    }

    /* a URL that was minted but did not load gets one more, minted again, before we say broken */
    async function hydrateShot(box) {
      const id = box.getAttribute('data-shot');
      const card = c.cards.find(x => x.item_id === id);
      if (!card) return;
      const say = t => { if (box.isConnected) box.innerHTML = '<span class="v5-shot-msg">' + esc(t) + '</span>'; };
      let attempt = 0, kind = 'image';
      const load = async () => {
        attempt++;
        try {
          const v = await cardVisual(card);
          kind = v.kind;
          /* SAY WHAT IT IS, ON THE ELEMENT. The chat, the drawer and the library all carry data-media-kind; this
             screen did not, which is why a portrait reel could still be cut off here by a rule that only knows
             about pictures. */
          try { box.setAttribute('data-media-kind', kind); } catch(e){}
          if (!v.path && !(v.paths && v.paths.length)) { say('مفيش ملف تصميم على العنصر'); return; }
          /* mint and load every path we have before giving up: a stale delivery row used to be enough
             to make a design that exists look broken */
          const cands = (v.paths && v.paths.length) ? v.paths : [v.path];
          let url = '', lastErr = '';
          for (let ci = 0; ci < cands.length; ci++){
            try { url = await freshSignedUrl(cands[ci]); break; }
            catch (e) {
              lastErr = (e && e.message) || 'refused'; url = '';
              /* a file with no preview is the normal case for anything uploaded before today: remember it so
                 the next repaint does not ask again */
              if (/\.thumb\.(webp|jpg)$/.test(cands[ci])) THUMB_MISS[cands[ci].replace(/\.thumb\.(webp|jpg)$/, '')] = 1;
            }
          }
          if (!url) {
            /* the path is there but no signed URL came back: say that, not «الصورة مش بتفتح» */
            if (box.isConnected) say('مفيش رابط للصورة — ' + (lastErr || 'الصلاحية مش مفتوحة'));
            return;
          }
          if (!box.isConnected) return;
          if (kind === 'other') {
            box.innerHTML = '<span class="v5-shot-msg">التصميم ملف ' + esc(v.mime || 'مش معروف') +
              ' — مش صورة ولا فيديو، فمش بيتعرض هنا.</span>';
            return;
          }
          if (kind === 'video') {
            /* ===== THE SAME TILE THE CHAT AND THE DRAWER USE =====
               One component, three screens. It is drawn by CSS, so opening an item costs nothing until he taps:
               24 of the 38 files are video and they are 96% of everything in the bucket. */
            const tile = root.__mjVideoTile ? root.__mjVideoTile() : '';
            box.innerHTML = tile || '<button type="button" class="v5-shot-play" data-vtile="1">' +
              '<span class="v5-shot-play-ic">▶</span><span class="v5-shot-play-t">فيديو · اضغط تشغله</span></button>';
            const btn = box.querySelector('[data-vtile]');
            if (btn) btn.addEventListener('click', function(){
              if (root.__mjVideoPlay) { root.__mjVideoPlay(box, url); return; }
              const vd = document.createElement('video');
              vd.className = 'v5-shot-vid';
              vd.controls = true; vd.playsInline = true; vd.preload = 'none';
              vd.setAttribute('playsinline', '');
              vd.onerror = function () { if (box.isConnected) say('الفيديو مش بيفتح'); };
              vd.src = url;
              box.innerHTML = '';
              box.appendChild(vd);
              const pr = vd.play(); if (pr && pr.catch) pr.catch(function(){});
            });
            return;
          }
          await new Promise(function (resolve, reject) {
            const im = new Image();
            try { im.decoding = 'async'; im.loading = 'lazy'; } catch (e) {}
            im.onload = function () {
              if (!box.isConnected) return resolve();
              box.innerHTML = '';
              im.className = 'v5-shot-img';
              im.alt = card.title || '';
              box.appendChild(im);
              resolve();
            };
            im.onerror = function () { reject(new Error('load')); };
            im.src = url;
          });
        } catch (e) {
          if (attempt < 2) { setTimeout(load, 300); return; }
          say(kind === 'video' ? 'الفيديو مش بيفتح' : 'الصورة مش بتفتح');
        }
      };
      say('بيحمّل التصميم…');
      load();
    }

    /* ===== THE CAMERA PAD NEVER SITS UNDER THE NUMBERS BAR =====
       Its offset is measured from the bar itself after every render, so folding the bar or turning the phone
       moves the pad with it instead of guessing a number that is wrong on some screen. */
    let hudMin = false;
    try { hudMin = localStorage.getItem('v5.hud.min') === '1'; } catch(e){}
    function syncPad() {
      try {
        const strip = el.querySelector('.v5-strip');
        const hud = el.querySelector('.v5-hud');
        if (!strip || !hud || !hud.classList.contains('on')) return;
        const r = strip.getBoundingClientRect();
        if (!r.height) return;
        /* distance from the bottom of the screen to the top of the bar, plus the grip's own height and a gap */
        const gap = Math.round(window.innerHeight - r.top + 22);
        document.documentElement.style.setProperty('--cam-pad-b', gap + 'px');
      } catch(e){}
    }
    window.addEventListener('resize', () => setTimeout(syncPad, 60));
    window.addEventListener('orientationchange', () => setTimeout(syncPad, 220));

    /* ===== THE HOME SCREEN IS NOT THE SCENE =====
       On the office route `render()` drew the header, the numbers bar and the nav — and nothing in between. The
       middle was the 3D canvas and only the canvas: a phone whose WebGL never drew (or drew an empty room) had a
       white rectangle between two working bars, with no content and nothing to tap. The screen now has a body of
       its own — a scene slot with a skeleton, and the day's work under it — and the office is a layer that appears
       inside the slot when it is ready. Nothing on this screen waits for the scene. */
    function homeBody(c, h) {
      const p = h.posts || {}, w = h.waiting || {};
      const items = (p.todayItems || []).slice(0, 3);
      const out = [];
      out.push('<div class="v5-scene-slot" id="v5-scene-slot">' +
        '<div class="v5-scene-sk" id="v5-scene-sk"><i></i><span>بنجهّز المكتب…</span></div>' +
        '<div class="v5-scene-err hide" id="v5-scene-err"><b>المشهد مش بيتحمّل</b>' +
          '<span>الشغل تحت شغال عادي.</span>' +
          '<button type="button" data-scene-retry="1">جرّب تاني</button></div>' +
        '</div>');
      out.push('<div class="v5-home-cards">');
      /* today's work, three of it, tappable */
      out.push('<div class="v5-sec">خطة النهاردة<span class="ln"></span><span class="n">' + num(p.today || 0) + '</span></div>');
      if (!items.length) {
        out.push('<div class="v5-card"><h3>مفيش حاجة مخططة النهاردة</h3>' +
          '<div class="why">الخطة بتتبني من عناصر الشهر المنشور.</div></div>');
      } else {
        out.push('<div class="v5-rows">' + items.map(x => {
          const ready = (function(){ try { return U.cardReady(x); } catch(e){ return false; } })();
          return '<button class="v5-row" data-go="post:' + esc(x.item_id) + '">' +
            '<span class="main"><span class="t">' + esc(x.title || 'بدون عنوان') + '</span>' +
            '<span class="s">' + esc(root.V5.POST_TYPES[x.item_type] || x.item_type || '') + ' · ' + esc(acct(c, x.client_id)) + '</span>' +
            (ready ? '<span class="v5-pill ok">تمام</span>' : '<span class="v5-pill warn">ناقص</span>') +
            '</span></button>';
        }).join('') + '</div>');
        if ((p.today || 0) > items.length)
          out.push('<button class="v5-more" data-go="today">كل خطة النهاردة (' + num(p.today) + ') ‹</button>');
      }
      /* who is waiting on him */
      out.push('<div class="v5-sec">مستني منك<span class="ln"></span><span class="n">' + num(w.count || 0) + '</span></div>');
      out.push('<div class="v5-card' + (w.count ? ' gold' : '') + '"><h3>' +
        (w.count ? (w.count + ' ' + (w.count === 1 ? 'سؤال مستنياك' : 'أسئلة مستنياك')) : 'مفيش حد مستني') + '</h3>' +
        '<div class="why">' + (w.count && w.oldest
          ? ('أقدم واحد ' + esc(w.oldest.name) + '، مستني من ' + esc(U.ago(w.oldest.minutes)) + '.')
          : 'آخر رسالة في كل محادثة منك.') + '</div>' +
        (w.count ? '<button class="v5-more" data-go="report:replies">افتح الأسئلة ‹</button>' : '') + '</div>');
      /* the last thing that happened, and who is here now */
      let last = null;
      try { last = ((h.chats && h.chats.rows) || [])[0] || null; } catch(e){ last = null; }
      let online = 0;
      try {
        const mineHere = _myPid(c);
        ((h.chats && h.chats.rows) || []).forEach(function(r){
          const pid = r && (r.personId || r.id);
          if (mineHere && String(pid || '') === mineHere) return;   /* nobody counts themselves */
          let on = null; try { if (EXT.presenceOf && pid) on = EXT.presenceOf(pid); } catch(e){ on = null; }
          if (on) online++;
        });
      } catch(e){}
      if (last || online) {
        out.push('<div class="v5-sec">المكتب دلوقتي<span class="ln"></span><span class="n">' + num(online) + ' أونلاين</span></div>');
        out.push('<div class="v5-card"><h3>' + (last ? esc(String(last.name || last.title || 'آخر رسالة')) : 'مفيش رسايل لسه') + '</h3>' +
          '<div class="why">' + (last ? esc(String(last.text || last.last || last.preview || '—')) : 'أول رسالة هتظهر هنا.') + '</div>' +
          '<button class="v5-more" data-go="chats">افتح المحادثات ‹</button></div>');
      }
      out.push('</div>');
      return out.join('');
    }
    /* the slot's own clock: the skeleton goes when the office has drawn one frame, and the small message takes
       its place when it has not — after twelve seconds, or the moment the scene reports a failure. */
    let __sceneTimer = null;
    function sceneWatch() {
      const slot = document.getElementById('v5-scene-slot'); if (!slot) return;
      const sk = document.getElementById('v5-scene-sk'), err = document.getElementById('v5-scene-err');
      const ok = function(){ slot.classList.add('ready'); if (sk) sk.style.display = 'none'; if (err) err.classList.add('hide'); };
      /* a scene that will not come is a strip, not a reserved hole: the slot gives its height back to the work */
      const bad = function(){ if (sk) sk.style.display = 'none'; if (err) err.classList.remove('hide');
        try { slot.classList.add('failed'); } catch(e){} };
      if (window.__sceneReady) return ok();
      if (window.__sceneFail) return bad();
      if (__sceneTimer) clearInterval(__sceneTimer);
      /* a lost WebGL context is reported the instant it happens, not on the next tick of this timer */
      try {
        if (!window.__sceneFailListen){
          window.__sceneFailListen = 1;
          document.addEventListener('mj-scene-fail', function(){ try { bad(); } catch(e){} });
        }
      } catch(e){}
      const t0 = Date.now();
      __sceneTimer = setInterval(function(){
        if (window.__sceneReady){ clearInterval(__sceneTimer); __sceneTimer = null; return ok(); }
        /* three seconds, not twelve: twelve seconds of reserved white is the same empty screen he reported,
           just with a later explanation. If the office has not drawn one frame by then it is not coming. */
        if (window.__sceneFail || Date.now() - t0 > 5000){ clearInterval(__sceneTimer); __sceneTimer = null; return bad(); }
      }, 400);
    }

    function render() {
      EXT.render = render;
      /* ===== THE LIST KEEPS ITS PLACE =====
         Every redraw rebuilt the whole layer, and a redraw happens on a timer (presence, unread, the clock) — so a
         list he had scrolled jumped back to the top under his finger. The scroll position is read before the draw
         and put back after it, on the same screen only. */
      let _sy = 0, _route = route;
      /* ===== A NEW PAGE OPENS AT THE TOP, AND ONLY «رجوع» GOES BACK TO WHERE HE WAS =====
         The restore below is right for a redraw of the SAME page (a timer repaint must not move his list), and
         wrong for a page change — it ran in a rAF, after the navigation had already set the new page to the top,
         and put the old page's offset back on the new one. That is the Groups page opening half way down with its
         header cut off. `__freshNav` is set by the navigation for exactly one render. */
      const _noRestore = !!__freshNav;
      try { const _s = document.querySelector('#v5 .v5-scr'); if (_s) _sy = _s.scrollTop || 0; } catch(e){}
      /* ===== سجل بسيط: مين بيرسم وامتى، والتمرير قبل وبعد ===== */
      const __slog = function(phase, extra){
        try {
          const s = document.querySelector('#v5 .v5-scr');
          const arr = (window.__scrollLog = window.__scrollLog || []);
          arr.push(Object.assign({ t: Date.now(), phase: phase, route: route, want: _sy,
            got: s ? s.scrollTop : null, h: s ? s.scrollHeight : 0, ch: s ? s.clientHeight : 0 }, extra || {}));
          if (arr.length > 50) arr.shift();
        } catch(e){}
      };
      __slog('render-start');
      const tp = topFor(route);
      const onScene = route === 'scene';
      /* the office page has its own chrome rules; the body carries the route so the stylesheet can name it */
      try { document.body.classList.toggle('v5-scene', onScene); } catch(e){}
      el.innerHTML =
        '<div class="v5-top' + (onScene ? ' on-scene' : '') + '">' +
          /* ONE BACK CONTROL, AND IT KNOWS WHERE «BACK» IS. The old target was guessed from whether the route
             had a colon, so a post went to «التقارير» and a department went to «التقارير» too. It now asks the
             route's parent. */
          /* ===== الرجوع والمنيو على كل صفحة =====
             محمد: «الرجوع طريقه تكون سهلة وجميلة ومهمة جداً، والثلاث شرط بتوع المنيو مش موجودين».
             الرجوع بقى على كل صفحة **ما عدا الرئيسية** (هي الجذر)، وبيرجع خطوة واحدة بس وبطريق مسدود آمن:
             لو الصفحة ملقتش أب، بيروح الرئيسية مش شاشة فاضية. والمنيو (☰) بقى جوه الهيدر نفسه كمان، مش
             معتمد على شريط التطبيق اللي فوق — لو اتخبّى أو اتغطى، الزرار لسه موجود وبيعمل نفس الحاجة. */
          /* ONE DATE, AND THE CLOCK BESIDE IT. The screen already names the day, so the clock line carries only the
             time under it — printing «الجمعة 18/12» twice, one line apart, is a duplicate, not a header. */
          (onScene ? '<div class="grow">' : '<div class="grow"><h1>' + esc(tp.t) + '</h1>') +
            (tp.sub
              ? '<div class="sub">' + esc(tp.sub) + ' <span class="v5-clock" id="v5-clock">· ' + clockTime() + '</span></div>'
              : '<div class="v5-clock solo" id="v5-clock">' + clockText() + '</div>') +
          '</div>' +
          /* ===== THE ROUND BUTTON IS A PHONE THING =====
             On a wide screen a floating + sits on the rows as they scroll past — padding only protects the last one.
             At 768 and up the same tap lives in the header, at the size of the other header buttons, and nothing
             floats over the list at all. The CSS decides which of the two is visible. */
          /* ===== ☰ إعدادات الصفحة (لكل صفحة، منفصل عن قايمة الموقع) =====
             محمد طلبها تلات مرات: «مفيش صفحة ليها إعداداتها». الزرار ده بيفتح إعدادات الصفحة نفسها بس،
             وجنبه ☰ الموقع في الشريط العلوي — اتنين مختلفين بوظيفتين مختلفتين. */
          (route === 'scene' ? '' : '<button class="v5-pgset" data-v5pgset="1" aria-label="إعدادات الصفحة">☰</button>') +
          (route === 'chats' ? '<button class="v5-newtop" data-v5newchat="1" aria-label="محادثة جديدة">+</button>' : '') +
          (onScene ? '<button class="v5-planpill" data-go="today">الخطة والأسئلة<span class="chev">‹</span></button>' : '') +
        '</div>' +
        /* ===== DIRECTION A: THE OFFICE IS THE PAGE =====
             The home body (plan card, scene slot, its own scrolling column) is not drawn on the office route at
             all: the 3D canvas underneath IS the screen. The numbers live in their own card under the header, and
             the plan moved into the sheet the pill opens. Every other route keeps its scrolling body unchanged. */
        (onScene ? '' : '<div class="v5-scr">' + safeBody(route) + '</div>') +
        (onScene ? '<div class="v5-nums"><div class="v5-strip">' + h.home.strip.map(s =>
            '<button data-go="' + (s.k === 'today' ? 'today' : s.k === 'wait' ? 'report:replies' : s.k === 'late' ? 'late' : 'report:posts') + '">' +
            '<b class="' + s.cls + (typeof s.v === 'number' ? '' : ' txt') + '">' +
            (typeof s.v === 'number' ? num(s.v) : esc(s.v)) + '</b><span>' + esc(s.l) + '</span></button>').join('') +
          '</div></div>' : '') +
        (onScene ? '' : '<div class="v5-hud' + (hudMin ? ' min' : '') + '">' +
          '<button class="v5-hudtog" data-hudtog="1" aria-label="' + (hudMin ? 'كبّر شريط الأرقام' : 'صغّر شريط الأرقام') + '">' + (hudMin ? '▴' : '▾') + '</button>' +
          '<div class="v5-strip">' + h.home.strip.map(s =>
            '<button data-go="' + (s.k === 'today' ? 'today' : s.k === 'wait' ? 'report:replies' : s.k === 'late' ? 'late' : 'report:posts') + '">' +
            '<b class="' + s.cls + (typeof s.v === 'number' ? '' : ' txt') + '">' +
            (typeof s.v === 'number' ? num(s.v) : esc(s.v)) + '</b><span>' + esc(s.l) + '</span>' +
            (s.sub ? '<span class="sub">' + esc(s.sub) + '</span>' : '') + '</button>').join('') +
          '</div>' +
        '</div>') +
        /* ===== رصّة ثابتة تحت المحتوى، مش طايرة فوقه =====
           محمد: «الزرّين بيغطوا الكلام». الأزرار بقت في صفّ داخل تخطيط الشاشة (بعد منطقة السكرول
           وقبل الشريط السفلي)، فالمحتوى بيخلص فوقها ومفيش حاجة بتتغطى — مش padding ولا مساحة وهمية. */
        '<div class="v5-dock" id="v5-dock">' +
          '<button class="v5-dock-btn" data-v5assist="1" aria-label="المساعد الذكي">✦</button>' +
          '<button class="v5-dock-btn" data-go="chats" aria-label="المحادثات">✉</button>' +
        '</div>' +
        '<div class="v5-nav" id="v5-nav">' + seatsNow(routeOpen).map(s => {
          /* ===== مصدر واحد للتبويب المضيء · ONE SOURCE FOR THE LIT TAB =====
             «الليدز» مش راوت v5: زرارها بيفتح شاشة المكتب (`#ldx` و`body.ldx-on`). الشاشة كانت
             بتلوّن الزرار بقواعد CSS، والشل بيلوّن تبويب الراوت كمان، فاتنين بيضيّوا مع بعض (شكوى
             محمد ١:٢٨). القرار بقى هنا وبس: طول ما شاشة المكتب مفتوحة، المضيء هو «الليدز»، ولما
             تقفل، الشل بيرجّع المضيء لتبويب الراوت. */
          const leadsOpen = (() => { try { return document.body.classList.contains('ldx-on'); } catch(e){ return false; } })();
          const on = leadsOpen ? (s.k === 'leads') : (route === s.k || (s.k === 'depts' && route.indexOf('dept:') === 0) ||
            (s.k === 'reports' && (route.indexOf('report:') === 0 || route.indexOf('post:') === 0)) ||
            (s.k === 'deliv' && (route === 'late' || route.indexOf('dlvc:') === 0)));
          return '<button class="' + (on ? 'on' : '') + '" data-go="' + s.k + '">' +
            '<span class="ic">' + s.ic + '</span><span>' + esc(s.l) + '</span>' +
            /* ONE NUMBER, ONE MEANING. The dot used to be today's waiting count on «النهاردة», so the screen
               carried three different counts in three badges. It is now the unread count, on the messages tab,
               which is the same number the bell and «ما اتقرشت» show. */
            (s.k === 'chats' && h.chats && h.chats.unread ? '<span class="dot">' + h.chats.unread + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      el.hidden = false;
      /* ===== الرجوع بعد الرسم، مش قبله =====
         الكتابة المتزامنة كانت بتتحصل والحاوية لسه قصيرة (innerHTML اتستبدل والارتفاع مالحقش)،
         فالبراوزر بيقصّها لصفر — وده «بينط لفوق لوحده» بالظبط. بنرجّع في rAF ونعيد المحاولة. */
      try {
        if (_sy && _route === route && !_noRestore){
          let tries = 0;
          const restore = function(){
            try {
              if (!_sy || _route !== route) return;
              const s2 = document.querySelector('#v5 .v5-scr');
              if (!s2) return;
              s2.scrollTop = _sy;
              __slog('restore-' + tries);
              const short = (s2.scrollHeight - s2.clientHeight) < _sy;
              if (s2.scrollTop < _sy && short && tries < 3){ tries++; requestAnimationFrame(restore); }
            } catch(e){}
          };
          requestAnimationFrame(restore);
        }
      } catch(e){}
      el.querySelectorAll('[data-shot]').forEach(hydrateShot);
      if (onScene) { try { sceneWatch(); } catch(e){} }
      syncPad();
    }

    function doCopy(which) {
      const id = (route.split(':')[1] || '');
      const card = c.cards.find(x => x.item_id === id);
      if (!card) return;
      if (!root.V5.hasImage(card)) { v5toast('مفيش صورة — مش هينفع يتنسخ', false); return; }
      let text = '', label = '';
      if (which === 'legacy') { text = String(card.caption || ''); label = 'الكابشن الحالي'; }
      else {
        const cap = root.V5.captionsOf(card)[which];
        if (!cap) return;
        text = cap.text; label = cap.label;
      }
      if (!text) return;
      copyText(text).then(function (ok) {
        v5toast(ok ? 'اتنسخ كابشن ' + label + ' — ' + root.V5.countFor(which === 'legacy' ? 'instagram' : which, text) + ' حرف'
                   : 'مش قادر أنسخ — اضغط مطوّل على النص وانسخه بإيدك', ok);
      });
    }

    async function doSend(which) {
      const id = (route.split(':')[1] || '');
      const card = c.cards.find(x => x.item_id === id);
      if (!card) return;
      if (!root.V5.hasImage(card)) { v5toast('مفيش صورة — مفيش حاجة بتتبعت من غيرها', false); return; }
      let text = '';
      if (which === 'legacy') text = String(card.caption || '');
      else { const cap = root.V5.captionsOf(card)[which]; if (!cap) { v5toast('الكابشن لسه ما اتكتبش', false); return; } text = cap.text; }
      if (!text) { v5toast('مفيش كابشن يتبعت', false); return; }
      v5toast('بيجهز الصورة…', true);
      let blob = null, name = '', file = null;
      try {
        /* minted at the tap and used at the tap: a signed URL from earlier is never reused */
        const v = await cardVisual(card);
        if (!v.path) { v5toast('مفيش ملف تصميم على العنصر', false); return; }
        const url = await freshSignedUrl(v.path);
        const res = await fetch(url);
        if (!res.ok) throw new Error('fetch ' + res.status);
        blob = await res.blob();
        name = fileNameOf(card, v.path);
        /* a reel is a visual too: mp4 goes out exactly like a picture */
        const sniffed = await sniffImage(blob) || (v.kind === 'video' ? v.mime : '') || (v.kind === 'image' ? v.mime : '');
        if (!sniffed) { v5toast('الملف اللي على العنصر مش صورة ولا فيديو — مش هينفع يتبعت', false); return; }
        file = new File([blob], name, { type: sniffed });
      } catch (e) {
        v5toast('مش قادر أجيب الصورة', false); return;
      }
      /* the sheet, or save the picture and copy the words. Never a link. */
      if (typeof navigator.share !== 'function') { saveAndCopy(blob, name, text); return; }
      try {
        if (navigator.canShare && !navigator.canShare({ files: [file] })) { saveAndCopy(blob, name, text); return; }
        await navigator.share({ files: [file], text: text });
        v5toast('اتبعت', true);
      } catch (e) {
        if (e && e.name === 'AbortError') return;   /* he closed the sheet: not a failure */
        if (window.console) console.log('[v5 send] share failed:', e && e.message);
        saveAndCopy(blob, name, text);
      }
    }

    /* ===== «اتسلّم» IS A WRITE ON THE DELIVERY ROW, AND IT IS THE ONLY THING THAT MOVES IT =====
       status is set to 'sent' — the office's one definition of delivered — with the time and the person stamped in
       `data`, and a line in `history`. The screen is not the truth: the row is. If the write is refused the row and
       the screen go back to what they were, so nothing reads «اتسلّم» that the database does not say. */
    /* ===== THE ROW'S `data` IS READ FROM THE SERVER BEFORE IT IS WRITTEN =====
       The delivery object the screens hold is the mapped one — mapDeliv spreads the row's `data` onto it and does
       not keep the raw object — so writing `data` from memory would drop every field the screen never loaded
       (workspace, kind, the captions copy, an older feedback). One read of the row's own `data`, then the merge.
       If that read fails the write does not happen at all: a half-known `data` is not worth a lost field. */
    async function dlvRawData(app, id) {
      try {
        const r = await app.SB.from('deliveries').select('id,data').eq('id', id).maybeSingle();
        if (r && r.error) return { err: r.error };
        return { data: (r && r.data && r.data.data) || {} };
      } catch (e) { return { err: e }; }
    }
    async function dlvMarkSent(id, btn) {
      const app = root.__app;
      if (!app || !app.DB || !app.SB) { v5toast('مفيش اتصال بالداتا', false); return; }
      const rowD = (app.DB.deliveries || []).find(x => String(x.id) === String(id));
      if (!rowD) { v5toast('التسليم ده مش موجود في الداتا', false); return; }
      if (String(rowD.status || '') === 'sent') { v5toast('متسجل اتسلّم خلاص', true); return; }
      if (btn) { btn.disabled = true; btn.textContent = 'بيسجّل…'; }
      const raw = await dlvRawData(app, id);
      if (raw.err) {
        if (btn) { btn.disabled = false; btn.textContent = 'اتسلّم'; }
        v5toast('مش قادر أقرا التسليم: ' + String((raw.err && raw.err.message) || raw.err), false);
        return;
      }
      const me = String((app.CURRENT && app.CURRENT.personId) || '');
      const at = new Date().toISOString();
      const data = Object.assign({}, raw.data, { delivered_at: at, delivered_by: me, delivered_manual: true });
      const hist = (rowD.history || []).slice();
      hist.push({ at: Date.now(), status: 'sent', by: me, manual: true });
      const before = { status: rowD.status, history: rowD.history, delivered_at: rowD.delivered_at };
      rowD.status = 'sent'; rowD.history = hist; rowD.delivered_at = at;
      let err = null;
      try {
        const r = await app.SB.from('deliveries').update({ status: 'sent', data: data, history: hist }).eq('id', id);
        if (r && r.error) err = r.error;
      } catch (e) { err = e; }
      if (err) {
        rowD.status = before.status; rowD.history = before.history; rowD.delivered_at = before.delivered_at;
        if (btn) { btn.disabled = false; btn.textContent = 'اتسلّم'; }
        v5toast('مش قادر أسجّل التسليم: ' + String((err && err.message) || err), false);
        return;
      }
      try { refresh(); } catch (e) { try { render(); } catch (e2) {} }
      v5toast('اتسجل: اتسلّم', true);
    }
    /* customer feedback is the client's words on the delivery that went to him — stored on the same row, so it
       reaches that client's library without a second table and without being typed twice */
    async function dlvSaveFeedback(id, ta, btn) {
      const app = root.__app;
      if (!app || !app.DB || !app.SB) { v5toast('مفيش اتصال بالداتا', false); return; }
      const rowD = (app.DB.deliveries || []).find(x => String(x.id) === String(id));
      if (!rowD) { v5toast('التسليم ده مش موجود في الداتا', false); return; }
      const text = String((ta && ta.value) || '').trim();
      if (btn) { btn.disabled = true; btn.textContent = 'بيحفظ…'; }
      const raw = await dlvRawData(app, id);
      if (raw.err) {
        if (btn) { btn.disabled = false; btn.textContent = 'حفظ الفيدباك'; }
        v5toast('مش قادر أقرا التسليم: ' + String((raw.err && raw.err.message) || raw.err), false);
        return;
      }
      const me = String((app.CURRENT && app.CURRENT.personId) || '');
      const fb = { text: text, at: new Date().toISOString(), by: me };
      const data = Object.assign({}, raw.data, { feedback: fb });
      const before = rowD.feedback;
      rowD.feedback = fb;
      let err = null;
      try {
        const r = await app.SB.from('deliveries').update({ data: data }).eq('id', id);
        if (r && r.error) err = r.error;
      } catch (e) { err = e; }
      if (err) {
        rowD.feedback = before;
        if (btn) { btn.disabled = false; btn.textContent = 'حفظ الفيدباك'; }
        v5toast('مش قادر أحفظ الفيدباك: ' + String((err && err.message) || err), false);
        return;
      }
      try { refresh(); } catch (e) { try { render(); } catch (e2) {} }
      v5toast(text ? 'الفيدباك اتحفظ على التسليم' : 'اتمسح الفيدباك', true);
    }
    /* ===== TYPING FILTERS AS IT IS TYPED =====
       A search field that needs a button is a field nobody uses on a phone. The list is redrawn on input, and the
       field keeps its value and its focus because the value is state and the caret is put back after the draw. */
    el.addEventListener('input', ev => {
      const q = ev.target && ev.target.closest ? ev.target.closest('[data-v5search]') : null;
      if (!q) return;
      chatsQuery = String(q.value || '');
      try { render(); } catch(e){}
      try {
        const again = document.querySelector('[data-v5search]');
        if (again){ again.focus(); const n = again.value.length; try { again.setSelectionRange(n, n); } catch(e){} }
      } catch(e){}
    });
    /* ===== سحب بإيدك لليمين = رجوع (محمد، ٢٣:٢٩) =====
       RTL: الرجوع معناه السحب لليمين، فالسحب بيبدأ من حرف الشمال وبيتحرك يمين.
       المستمع على document (capture) مش على #v5، عشان يشتغل مهما كانت الطبقة اللي فوق عند الحرف.
       وفيه حالة ظاهرة على window عشان يتأكد من أي جهاز: window.__v5Swipe */
    (function(){
      const EDGE = 40, MIN = 50;
      const S = { armed:false, dx:0, dy:0, fired:0, lastReason:'', lastFire:'', lastAt:0 };
      window.__v5Swipe = S;
      let sx = 0, sy = 0, live = false;
      const horizOwner = function(node){
        for (let n = node; n && n !== document.body; n = n.parentNode){
          if (!n.getBoundingClientRect) continue;
          const cs = getComputedStyle(n);
          if (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 4) return true;
        }
        return false;
      };
      const down = function(ev){
        if (ev.isPrimary === false) return;
        live = false; S.armed = false; S.dx = 0; S.dy = 0;
        if (ev.clientX > EDGE){ if (!S.lastFire) S.lastReason = 'not-edge x=' + Math.round(ev.clientX); return; }
        const t = ev.target;
        if (t && t.closest && t.closest('input,textarea,[contenteditable]')){ S.lastReason = 'input'; return; }
        if (horizOwner(t)){ S.lastReason = 'h-scroller'; return; }
        sx = ev.clientX; sy = ev.clientY; live = true; S.armed = true; S.lastReason = 'armed';
      };
      const move = function(ev){
        if (!live) return;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        S.dx = Math.round(dx); S.dy = Math.round(dy);
        if (Math.abs(dy) > Math.abs(dx) + 14){ live = false; S.lastReason = 'vertical'; return; }
        if (dx > MIN){
          live = false; S.fired++; S.lastAt = Date.now(); S.lastReason = 'fired dx=' + Math.round(dx);
          S.lastFire = S.lastReason;
          try { back(); } catch(e){ S.lastReason = 'back-threw'; }
        }
      };
      const up = function(){ live = false; S.armed = false; };
      document.addEventListener('pointerdown', down, true);
      document.addEventListener('pointermove', move, true);
      document.addEventListener('pointerup', up, true);
      document.addEventListener('pointercancel', up, true);
      document.addEventListener('touchstart', function(ev){
        const t = ev.touches && ev.touches[0]; if (!t) return;
        down({ isPrimary:true, clientX:t.clientX, clientY:t.clientY, target:ev.target });
      }, true);
      document.addEventListener('touchmove', function(ev){
        const t = ev.touches && ev.touches[0]; if (!t) return;
        move({ clientX:t.clientX, clientY:t.clientY });
      }, true);
      document.addEventListener('touchend', up, true);
      /* للتأكد المباشر من أي جهاز: __v5SwipeTry() بتنفّذ نفس اللي السحب بيعمله */
      window.__v5SwipeTry = function(){
        try {
          const ok = !!back();
          S.fired++; S.lastAt = Date.now(); S.lastReason = 'try() ' + (ok ? 'went-back' : 'nothing-to-go-back-to');
          S.lastFire = S.lastReason;
          return ok;
        } catch(e){ S.lastReason = 'try() threw'; return false; }
      };
    })();

    /* ===== الشريط بياخد ضغطته الأول، ومحدش يخطفها =====
       محمد: «لما بدوس على المكتب تحت بيفتح لي صفحة الشات». الضغطة الحقيقية على الزرار في الهارنس
       بتوصل صح، يعني فيه مستمع تاني في اللايف (بيظهر مع جلسة حقيقية) بياخد نفس الضغطة أو بيغيّر
       الراوت بعدها. الحل: مستمع على الشريط نفسه في مرحلة الـcapture، بيمنع إن الضغطة تكمل لحد تاني،
       وبعد ٣٥٠ مللي بيتأكد إننا لسه على الشاشة اللي اتطلبها — لو حد غيّرها، بيرجّعها. */
    try {
      const navEl = () => el.querySelector('#v5-nav');
      const onSeat = function(ev){
        const b = ev.target && ev.target.closest ? ev.target.closest('#v5-nav button[data-go]') : null;
        if (!b) return;
        const want = b.getAttribute('data-go');
        if (!want) return;
        /* ===== الليدز مش شاشة v5 =====
           الزرار بيفتح شاشة المكتب نفسها (EXT.openLeads). الكود كان كمان بيحوّل راوت v5 لـ'leads'،
           ومفيش شاشة v5 بالاسم ده — فالشاشة كانت بتفضل فاضية وتبان «معلّقة». التاب مابيغيّرش راوت v5. */
        if (String(want) === 'leads'){
          /* من جوه المشهد مفيش معالج تاني بياخد الضغطة، فالإرجاع لوحده كان بيسيب الزرار ميت.
             الزرار بيعمل النتيجة بنفسه من أي صفحة: بيفتح شاشة الليدز الحقيقية. */
          ev.preventDefault(); ev.stopPropagation();
          try {
            if (typeof EXT.openLeads === 'function'){ EXT.openLeads(); }
            else { v5toast('شاشة الليدز مش متاحة دلوقتي', false); }
          } catch(e){ v5toast('مش قادر أفتح الليدز', false); }
          return;
        }
        ev.preventDefault();
        ev.stopPropagation();
        /* ===== الضغطة على تاب تاني بتقفل شاشة المكتب =====
           الشاشة بتقف فوق v5، فلما تكون مفتوحة ويدوس على «المحادثات» الضغطة كانت بتغيّر الراوت تحتها
           وهو لسه شايف الليدز — «بيفضل ثابت على الليد». التنقل بيقفلها الأول. */
        try { if (window.MJ_LEADS && typeof window.MJ_LEADS.close === 'function' && document.body.classList.contains('ldx-on')) window.MJ_LEADS.close(); } catch(e){}
        try { go(want); } catch(e){}
        setTimeout(function(){
          try { if (route !== want) go(want); } catch(e){}
        }, 350);
      };
      /* ===== الزرار نفسه بياخد اللمسة =====
         في المشهد التلاتي الأبعاد فيه معالج على الطبقة اللي فوق بيمسك الضغطة قبل ما توصل للشريط،
         فاللمس الحقيقي مكانش بيوصل onSeat (الكليك الصناعي كان بيوصل — وده اللي ضحّك علينا).
         الهاندلر بقى على كل زرار نفسه + pointerup كاحتياط، وبتباعد 400 مللي عشان مايتنفذش مرتين. */
      const bind = function(){
        const n = navEl();
        if (!n || n.__seatBound) return;
        n.__seatBound = 1;
        n.addEventListener('click', onSeat, true);
        Array.prototype.forEach.call(n.querySelectorAll('button[data-go]'), function(b){
          if (b.__seatOwn) return;
          b.__seatOwn = 1;
          const own = function(ev){
            const now = Date.now();
            if (b.__seatAt && now - b.__seatAt < 400) return;
            b.__seatAt = now;
            onSeat(ev);
          };
          b.addEventListener('click', own);
          b.addEventListener('pointerup', own);
        });
      };
      bind();
      const mo = new MutationObserver(bind);
      mo.observe(el, { childList: true, subtree: true });
    } catch(e){}
    el.addEventListener('click', ev => {
      /* the scene's own retry: reload is the honest retry for a canvas that never drew */
      const sr = ev.target.closest('[data-scene-retry]');
      if (sr){ try { location.reload(); } catch(e){} return; }
      const tg = ev.target.closest('[data-hudtog]');
      if (tg){
        hudMin = !hudMin;
        try { localStorage.setItem('v5.hud.min', hudMin ? '1' : '0'); } catch(e){}
        render();
        return;
      }
      const seg = ev.target.closest('[data-cap]');
      if (seg) { capPick = seg.getAttribute('data-cap'); capTouched = true; render(); return; }
      /* the delivery row's caption: switch platform, read more, copy the whole text */
      const dst = ev.target.closest('[data-dlcap]');
      if (dst){
        const wrap = dst.closest('.v5-capstrip'); if (!wrap) return;
        const want = dst.getAttribute('data-p');
        Array.prototype.forEach.call(wrap.querySelectorAll('.v5-capseg-b'), b => b.classList.toggle('on', b.getAttribute('data-p') === want));
        Array.prototype.forEach.call(wrap.querySelectorAll('.v5-capx'), x => x.classList.toggle('hide', x.getAttribute('data-p') !== want));
        const cm = wrap.querySelector('.v5-capmore'); if (cm) cm.setAttribute('data-p', want);
        const cc = wrap.querySelector('.v5-capcopy'); if (cc) cc.setAttribute('data-p', want);
        return;
      }
      const dmr = ev.target.closest('[data-dlmore]');
      if (dmr){
        const wrap = dmr.closest('.v5-capstrip'); if (!wrap) return;
        const x = wrap.querySelector('.v5-capx[data-p="' + dmr.getAttribute('data-p') + '"]'); if (!x) return;
        const open = x.classList.toggle('open');
        dmr.textContent = open ? 'اقرأ أقل' : 'اقرأ المزيد';
        return;
      }
      const dcp = ev.target.closest('[data-dlcopy]');
      if (dcp){
        const wrap = dcp.closest('.v5-capstrip'); if (!wrap) return;
        const x = wrap.querySelector('.v5-capx[data-p="' + dcp.getAttribute('data-p') + '"]');
        const txt = x ? String(x.textContent || '') : '';
        if (!txt) return;
        copyText(txt).then(function(ok){
          v5toast(ok ? 'اتنسخ الكابشن — ' + root.V5.countFor(dcp.getAttribute('data-p'), txt) + ' حرف'
                     : 'مش قادر أنسخ — اضغط مطوّل على النص وانسخه بإيدك', ok);
        });
        return;
      }
      const ps = ev.target.closest('[data-person]');
      if (ps) { openPerson(ps.getAttribute('data-person')); return; }
      const tb = ev.target.closest('[data-v5chattab]');
      if (tb){ const v = tb.getAttribute('data-v5chattab'); if (v && v !== chatsTab){ chatsTab = v; try { render(); } catch(e){} } return; }
      const cchip = ev.target.closest('[data-v5chip]');
      if (cchip){ const v = cchip.getAttribute('data-v5chip') || 'all'; if (v !== chatsChip){ chatsChip = v; try { render(); } catch(e){} } return; }
      const aw = ev.target.closest('[data-v5askwork]');
      if (aw){ try { if (EXT.askWork) EXT.askWork(aw.getAttribute('data-v5askwork')); } catch(e){} return; }
      const nc = ev.target.closest('[data-v5newchat]');
      if (nc){ try { if (EXT.startConversation) EXT.startConversation(); } catch(e){} return; }
      const bk = ev.target.closest('[data-v5back]');
      if (bk){ back(); return; }
      const vm = ev.target.closest('[data-v5more]');
      if (vm){ const k = vm.getAttribute('data-v5more'); V5_SHOWN[k] = v5Shown(k) + 30; try { render(); } catch(e){} return; }
      const dvc = ev.target.closest('[data-dlvc]');
      if (dvc){ const id = dvc.getAttribute('data-dlvc') || ''; dlvClient = id; go(id ? ('dlvc:' + id) : 'deliv'); return; }
      const dvok = ev.target.closest('[data-dlvok]');
      if (dvok && !dvok.disabled){ dlvMarkSent(dvok.getAttribute('data-dlvok'), dvok); return; }
      const dvfb = ev.target.closest('[data-dlvfb]');
      if (dvfb && !dvfb.disabled){
        const box = dvfb.closest('.v5-fb');
        const ta = box ? box.querySelector('.v5-fbt') : null;
        dlvSaveFeedback(dvfb.getAttribute('data-dlvfb'), ta, dvfb); return;
      }
      const lbc = ev.target.closest('[data-lbclient]');
      if (lbc){ lbClient = lbc.getAttribute('data-lbclient') || ''; try { render(); } catch(e){} return; }
      const chat = ev.target.closest('[data-v5chat]');
      if (ev.target.closest('[data-v5menu]')){
        try { const b = document.getElementById('btn-menu'); if (b) b.click(); } catch(e){}
        return;
      }
      const gg = ev.target.closest('[data-v5go]');
      if (gg){ go(String(gg.getAttribute('data-v5go') || 'home')); return; }
      const pgs = ev.target.closest('[data-v5pgset]');
      if (pgs){ try { openPageSettings(); } catch(e){} return; }
      const asb = ev.target.closest('[data-v5assist]');
      if (asb){ try { if (typeof EXT.assistOpen === 'function') EXT.assistOpen(); } catch(e){} return; }
      const nch = ev.target.closest('[data-v5newchat]');
      if (nch){ try { if (typeof EXT.startConversation === 'function') EXT.startConversation(); else v5toast('ابدأ محادثة من الفريق', false); } catch(e){} return; }
      const tt = ev.target.closest('[data-v5team]');
      if (tt){ teamTab = String(tt.getAttribute('data-v5team') || 'all'); render(); return; }
      const removeEmployee = ev.target.closest('[data-v5remove]');
      if (removeEmployee){ openEmployeeRemoveConfirm(c, removeEmployee.getAttribute('data-v5remove'), render); return; }
      const restoreEmployee = ev.target.closest('[data-v5restore]');
      if (restoreEmployee){ runEmployeeAction(c, restoreEmployee.getAttribute('data-v5restore'), true, render); return; }
      if (chat){ try { if (EXT.openPerson) EXT.openPerson(chat.getAttribute('data-v5chat')); } catch(e){} return; }
      const dl = ev.target.closest('[data-v5dl]');
      if (dl) { v5Download(dl.getAttribute('data-v5dl'), dl); return; }
      const sd = ev.target.closest('[data-send]');
      if (sd && !sd.disabled) { doSend(sd.getAttribute('data-send')); return; }
      const cp = ev.target.closest('[data-copy]');
      if (cp && !cp.disabled) { doCopy(cp.getAttribute('data-copy')); return; }
      const ub = ev.target.closest('[data-unread]');
      if (ub){ if (o.openUnread) { try { o.openUnread(); } catch(e){} } return; }
      const b = ev.target.closest('[data-go]');
      if (!b) return;
      /* «الليدز» is the app's screen, not a v5 route: the bar asks the office to open it rather than routing to
         a screen v5 does not have */
      if (b.getAttribute('data-go') === 'leads'){
        /* a tab that does nothing is worse than no tab: if the office cannot open its own leads screen,
           the bar says so rather than swallowing the tap */
        try {
          if (typeof EXT.openLeads === 'function') { EXT.openLeads(); }
          else { v5toast('شاشة الليدز مش متاحة دلوقتي — افتحها من المكتب', false); }
        } catch(e){ v5toast('مش قادر أفتح الليدز — ' + String(e && e.message || e), false); }
        return;
      }
      try { if (window.MJ_LEADS && typeof window.MJ_LEADS.close === 'function' && document.body.classList.contains('ldx-on')) window.MJ_LEADS.close(); } catch(e){}
      go(b.getAttribute('data-go'));
    });

    /* the bytes go through the office's own save (EXT.saveMedia, handed in at mount): one implementation of
       «fetch → blob → objectURL → a[download]» in the whole app, so Android behaves the same everywhere */
    async function v5Download(itemId, btn) {
      const card = c.cards.find(x => x.item_id === itemId);
      if (!card) return;
      const idle = (btn && (btn.getAttribute('data-lbl') || btn.textContent)) || 'تحميل';
      const say = function (txt, busy) {
        if (!btn) return;
        try { btn.textContent = txt; btn.disabled = !!busy; btn.classList.toggle('busy', !!busy); } catch (e) {}
      };
      if (!EXT.saveMedia) { say(idle, false); return; }
      try {
        const v = await cardVisual(card);
        const path = v.path || (v.paths && v.paths[0]) || '';
        if (!path) { say(idle, false); return; }
        await EXT.saveMedia(path, v.name, v.mime, btn);
      } catch (e) { say(idle, false); }
    }

    /* ===== EVERY SCREEN HAS A WAY BACK, AND THE PHONE'S OWN BACK WORKS =====
       `go()` changed the screen without telling the browser, so on Android the hardware back left the app from
       any sub-screen: a post, a department, a report. Now each route change is a history entry, and the app's
       own back control and the phone's back key walk the same path. The root screen pushes nothing, so a press
       on the floor still leaves the app — that one is his to make. */
    /* ===== A DOOR THAT IS NOT IN THE MENU IS NOT A DOOR =====
       Hiding a row hides the row; it does not close the route. A typed URL, an old back button or a bookmark used to
       draw a screen the account may not read. Each route names the key that opens it, and a route the account cannot
       open lands on the office instead. No answer from the app yet means no locking on a guess. */
    const ROUTE_CAP = {
      scene:'office', today:'office', depts:'office', chats:'office',
      leads:'leads_view', late:'deliveries', deliv:'deliveries', dlvc:'deliveries',
      /* ===== EVERY ROUTE NAMES ITS OWN KEY =====
         The first version listed only some of them, so «money» and «posts» were not in the table at all and any
         account could open them by typing the route. A route with no entry here is a door with no lock: every
         screen the shell can draw is listed, and one that is missing is a bug, not a permission. */
      reports:'money', report:'money', money:'money', invoices:'money',
      post:'posts', posts:'posts', library:'library',
      clients:'clients', client:'clients', account:'clients', intake:'clients',
      docs:'docs', pricing:'pricing', tasks:'tasks', team:'team', perms:'team', caps:'manage_permissions',
      staffrep:'attendance', training:'training', chatlog:'chatlog', team:'office', online:'office', waiting:'office',
      home:'office', agents:'office', groups:'office', tasks:'tasks'
    };
    function routeOpen(r){
      try {
        const k = String(r || 'scene').split(':')[0];
        const cap = ROUTE_CAP[k];
        if (!cap || !EXT.capOk) return true;
        return !!EXT.capOk({ cap: cap });
      } catch(e){ return true; }
    }
    /* ===== كل تاب بيفتكر آخر صفحة جواها (في الجلسة بس) =====
       محمد: بيدخل المحادثات، يروح الجروبات، يطلع، يرجع المحادثات — عايز يلاقي نفسه في الجروبات.
       الذاكرة دي في الرام مش على الجهاز: الفتح البارد بيرجع المشهد دايمًا، وده مش بيتغير. */
    /* ===== كل لمسة تمرير بتتسجل ===== */
    try {
      document.addEventListener('scroll', function(ev){
        try {
          const t = ev.target;
          if (!t || !t.classList || !t.classList.contains('v5-scr')) return;
          const arr = (window.__scrollLog = window.__scrollLog || []);
          window.__lastUserScroll = Date.now();
          arr.push({ t: Date.now(), phase: 'user-scroll', route: route, want: null, got: t.scrollTop, h: t.scrollHeight, ch: t.clientHeight });
          if (arr.length > 50) arr.shift();
        } catch(e){}
      }, { passive: true, capture: true });
    } catch(e){}

    /* البراوزر بيرجّع التمرير بنفسه مع history — بنوقفه عشان إحنا اللي بنتحكم فيه */
    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch(e){}

    const tabMem = {};
    const scrollMem = {};      /* route -> where he was on it, so «رجوع» restores and forward navigation does not */
    let __freshNav = false;    /* true for the one render that belongs to a page change */
    /* ===== تاب بيفتكر صفحاته هو بس =====
       محمد: «المكتب ساعات يفتح المحادثات، والليدز بيهنّج». السبب واحد: الذاكرة كانت بترجّع أي صفحة
       اتخزنت تحت التاب، حتى لو مش بتاعته، أو صفحة مش موجودة — فالشاشة تقعد على الفاضي (هنّج) أو تفتح
       تاب تاني. الجدول ده هو الحد: التاب مايقدرش يرجّع غير صفحة من صفحته، وغير كده يرجع لجذره. */
    const TAB_PAGES = {
      scene: ['scene'],
      chats: ['chats','groups','team','agents','online','waiting'],
      leads: ['leads','clients','client','account','intake','money','invoices','pricing','docs','tasks'],
      deliv: ['deliv','late','dlvc','library'],
      today: ['today','post','depts','dept','reports','report'],
    };
    const TAB_ROOTS = ['scene','chats','leads','deliv','today'];
    function tabOf(x){
      const k = String(x || '').split(':')[0];
      for (const t in TAB_PAGES){ if (TAB_PAGES[t].indexOf(k) >= 0) return t; }
      return '';
    }
    /* صفحة مسموحة للتاب ده؟ (المفتاح قبل النقطتين: dlvc:12 بتتحسب dlvc) */
    function pageOfTab(tab, page){
      const k = String(page || '').split(':')[0];
      return (TAB_PAGES[tab] || []).indexOf(k) >= 0;
    }
    /* fresh=true: الاختيار الصريح بيكسب الذاكرة. من غيرها، «المحادثات» من صفحة الجروبات كانت بترجّعه
       للجروبات تاني (الذاكرة بتاعت تاب المحادثات = groups) ويبان زرار مابيعملش حاجة. */
    function go(r, fromHistory, fresh) {
      let next = r || 'scene';
      /* 'leads' بيتمنع من الأول: مفيش شاشة v5 بالاسم ده، وأي محاولة توصلها بتسيب الشاشة فاضية */
      if (String(next) === 'leads') return;
      /* اختيار تاب: لو ليه صفحة داخلية محفوظة، نرجّعها — إلا لو الطلب نفسه صفحة معيّنة */
      const asTab = TAB_ROOTS.indexOf(String(next)) >= 0;
      /* الرجوع وجهة صريحة: ذاكرة التاب مابتدخّلش فيها. كانت هي اللي بترجّعه لصفحة تانية أو للمنيو. */
      /* ===== «المحادثات» مالهاش ذاكرة =====
         قرار محمد: «لما اجي ادوس على المحادثات تفتح الكروت على طول… دي البوابة الرئيسية اللي بتوديني على قسم
         الرسائل». فدوسة التاب بترجّعه للكروت كل مرة، مش لآخر صفحة كان فيها. الرجوع بالزرار لسه بيمشي على
         تاريخه الحقيقي (fromHistory)، والتابات التانية (المكتب والتسليمات والنهاردة والليدز) زي ما هي. */
      const _noMem = String(next) === 'chats';
      if (asTab && !fresh && !fromHistory && !_noMem){
        const mem = tabMem[next];
        /* الرجوع مشروط بثلاثة: من نفس التاب، والصفحة موجودة، والراوت بيفتح. أي واحدة تفشل → جذر التاب. */
        if (mem && mem !== next && pageOfTab(next, mem) && routeOpen(mem)) next = mem;
        else next = next;                      /* جذر التاب، مش المشهد */
      }
      /* الصفحة اللي مش بتفتح مابتتحوّلش للمشهد وهي جوه تاب: بترجع لجذر تابها */
      if (!routeOpen(next)) next = asTab ? String(r || 'scene') : 'scene';
      if (!routeOpen(next)) next = 'scene';
      const prev = route;
      /* قبل ما نسيب الشاشة الحالية، نحفظها تحت تابها */
      try { const tp = tabOf(prev); if (tp && prev !== next) tabMem[tp] = prev; } catch(e){}
      /* الرجوع مايحطّش الشاشة اللي سابها في الستاك تاني، وإلا الرجوع يفضل يترنّح بين شاشتين */
      if (!fromHistory && prev && prev !== next) { hist.push(prev); if (hist.length > 24) hist.shift(); }
      /* أي تنقل بيقفل الطبقات اللي فوق (ليدز/درج/شيت/ثريد) — من غير كده الليدز بتفضل على كل حاجة. */
      if (prev !== next){ try { if (typeof EXT.closeLayers === 'function') EXT.closeLayers(); } catch(e){} }
      route = next;
      /* صفحة جديدة = الشيت القديم مالوش لازمة عليها */
      try { closePageSettings(); } catch(e){}
      /* الصفحة اللي هو فيها بتتحفظ، عشان لو قفل التطبيق ورجع يلاقي نفسه مكانه — حتى جوه الإعدادات */
      try { localStorage.setItem('mj_v5_route', String(route)); } catch(e){}
      if (!fromHistory && next !== 'scene' && next !== prev){
        try { history.pushState({ mj: 'v5', route: next }, ''); } catch(e){}
      }
      if (o.onRoute) o.onRoute(route);
      /* where he was on the page he is leaving, so «رجوع» can put him back there */
      try { const sc0 = el.querySelector('.v5-scr'); if (sc0 && prev) scrollMem[String(prev)] = sc0.scrollTop || 0; } catch(e){}
      try { __freshNav = true; } catch(e){}
      render();
      try { __freshNav = false; } catch(e){}
      /* ===== EVERY PAGE OPENS AT ITS TOP — ONE RULE, AT THE NAVIGATION LAYER =====
         «أي صفحة بنفتحها في الموقع بتفتح من أولها، ما بتفتحش من تحت.» The offset was carried on a container that
         never unmounts, and the restore above put it back after the reset. Forward navigation resets; «رجوع»
         restores the page he came from; a thread is the one exception and still lands at its newest message. */
      const want = fromHistory ? (scrollMem[String(next)] || 0) : 0;
      const applyScroll = function(){
        try {
          const s2 = el.querySelector('#v5 .v5-scr') || el.querySelector('.v5-scr');
          if (s2) s2.scrollTop = want;
          try { window.scrollTo(0, 0); } catch(e){}
          try { const ds = document.scrollingElement; if (ds) ds.scrollTop = 0; } catch(e){}
        } catch(e){}
      };
      applyScroll();
      /* the content may still be growing when this runs, so the same answer is given once more on the next frame */
      try { requestAnimationFrame(applyScroll); } catch(e){}
    }
    /* the parent of a route: where «رجوع» goes when nothing else is open */
    function parentOf(r){
      const s = String(r || '');
      if (s.indexOf(':') > 0) {
        const k0 = s.split(':')[0];
        if (k0 === 'post') return 'today';
        if (k0 === 'dept') return 'depts';
        if (k0 === 'dlvc') return 'deliv';
        return 'reports';
      }
      if (s === 'today' || s === 'deliv' || s === 'late' || s === 'depts' || s === 'reports' || s === 'library') return 'scene';
      return 'scene';
    }
    /* one real step: every go() records the screen it left, back() returns to it. With nothing
       recorded the step is home, never a blank screen and never the same screen twice. */
    const hist = [];
    /* ===== إعدادات الصفحة: ☰ بتاعها هي، مش قايمة الموقع =====
       كل بند هنا بيعمل حاجة حقيقية (بيفتح شاشة موجودة أو إجراء موجود) — مفيش بند شكله إعداد ومالوش وظيفة. */
    function pageSettingsItems(){
      const out = [];
      const add = (label, sub, run) => out.push({ l: label, s: sub, run: run });
      /* كل بند بيرجّع true/false: اللي مابيعملش حاجة بيقول، ومابيعديش في صمت. */
      const sec = (k) => function(){ try { return EXT.openSection(k) === true; } catch(e){ return false; } };
      const open = (r) => function(){ try { go(r, false, true); return true; } catch(e){ return false; } };
      if (route === 'team'){
        add('صلاحيات الفريق', 'مين يوافق على إيه', sec('perms'));
        add('العملاء', 'كل عميل وبرانده', sec('clients'));
      } else if (route === 'chats'){
        add('محادثة جديدة', 'ابدأ محادثة مع حد', function(){
          try { if (typeof EXT.startConversation === 'function'){ EXT.startConversation(); return true; } } catch(e){}
          try { go('team', false, true); return true; } catch(e){ return false; }
        });
      } else if (route === 'groups' || route.indexOf('groups') === 0){
        /* من صفحة الجروبات: مخرج حقيقي. «المحادثات» هنا لازم تفتح المحادثات فعلًا، مش ترجّعه للجروبات
           بذاكرة التاب — عشان كده go(..., true). */
        add('كل المحادثات', 'شوف كل محادثاتك', open('chats'));
        add('الفريق', 'كل الناس اللي في المكتب', open('team'));
      } else if (route === 'deliv' || route === 'late'){
        add('مكتبة الأعمال', 'كل اللي اتعمل', sec('library'));
      } else if (route === 'today'){
        add('الخطة والأسئلة', 'اللي مستني قرار', open('report:replies'));
      } else if (route === 'leads'){
        add('العملاء', 'كل عميل وبرانده', sec('clients'));
      }
      /* 'staff' مكانش قسم موجود في الدرج أصلًا (الأقسام: team · staffrep · perms · clients …)،
         فالبند ده كان بيفتح قسم مش معروف = ولا حاجة. */
      add('إعدادات الحساب', 'بيانات الشركة والحساب', sec('more'));
      return out;
    }
    function openPageSettings(){
      closePageSettings();
      const items = pageSettingsItems();
      const _k = String(route).split(':')[0];
      const _seat = SEATS_ALL.filter(function(x){ return x.k === _k; })[0];
      const tp = { t: (T[_k] && T[_k].t) || (_seat && _seat.l) || 'الصفحة' };
      const box = document.createElement('div');
      box.id = 'v5-pgset-sheet';
      box.innerHTML = '<div class="pg-wrap"><div class="pg-head"><b>إعدادات ' + esc(tp.t || 'الصفحة') + '</b>' +
        '<button class="pg-x" data-pgclose="1" aria-label="إغلاق">✕</button></div>' +
        items.map(function(it, i){ return '<button class="pg-row" data-pgi="' + i + '"><span><b>' + esc(it.l) + '</b>' +
          (it.s ? '<i>' + esc(it.s) + '</i>' : '') + '</span><span class="pg-chev">‹</span></button>'; }).join('') +
        '</div>';
      /* ===== الشيت على body مش جوه #v5 =====
         جوه #v5 كان بيموت مع أول render (الشل بيعيد بناء المحتوى)، و#v5 نفسها pointer-events:none.
         طبقة modal مكانها body: بتعيش، وبتلمس، ومابتتأثرش بأي إعادة رسم. */
      document.body.appendChild(box);
      /* ===== كل صف عنده الهاندلر بتاعه، مش صف واحد بالنيابة =====
         التفويض + setTimeout(60) كان بيسيب الصف يتقفل قبل ما الإجراء يشتغل، والنتيجة إنه يبان
         «بيشتغل» والشاشة ماتتحركش. الإجراء بيتربط بالزرار نفسه وقت البناء، وبينفّذ في نفس اللمسة. */
      Array.prototype.forEach.call(box.querySelectorAll('[data-pgi]'), function(btn, i){
        btn.addEventListener('click', function(ev){
          try { ev.preventDefault(); ev.stopPropagation(); } catch(e){}
          const it = items[i];
          closePageSettings();
          if (!it) return;
          let ok = false;
          try { ok = it.run(); } catch(e){ ok = false; }
          if (ok === false){ try { v5toast('مش متاح دلوقتي', false); } catch(e){} }
        });
      });
      box.addEventListener('click', function(ev){
        if (ev.target.closest('[data-pgclose]') || ev.target === box){ closePageSettings(); return; }
      });
    }
    /* ===== الشيت بيتقفل من مكانين: الـ✕ وزرار الموبايل =====
       الشل هو اللي بينادي الدالة دي لما زرار الرجوع يتضغط والشيت مفتوح (popstate في app). */
    function closePageSettings(){ try { const b = document.getElementById('v5-pgset-sheet'); if (b) b.remove(); } catch(e){} }
    try { if (window.__V5) window.__V5.closePageSettings = closePageSettings; } catch(e){}
    function back() {
      const r = route;
      /* the settings sheet this page opened is the first thing back closes — it is on top of the page, so it is
         what «رجوع» means while it is open */
      try { if (document.getElementById('v5-pgset-sheet')){ closePageSettings(); return; } } catch(e){}
      /* ===== الطبقة المفتوحة الأول =====
         الثريد والدرج والشيت مش شاشات v5، فكان الرجوع من ثريد جروب بيقفّل الستاك كله ويروح المشهد.
         الأول نقفل اللي مفتوح فوق، وبعدها خطوة واحدة في الستاك. */
      try { if (o.closeTopLayer && o.closeTopLayer()) return true; } catch(e){}
      if (!r || r === 'scene' || r === 'home') return false;
      /* a client inside the library steps back to the client list before it steps back to the floor */
      if (r === 'library' && lbClient){ lbClient = ''; render(); return true; }
      let prev = '';
      while (hist.length) { const x = hist.pop(); if (x && x !== r) { prev = x; break; } }
      /* مفيش سجل (مثلًا بعد ريلود رجّعه لصفحة): الخطوة للرئيسية — «home» شاشة تانية مش المكان اللي
         جه منه، والمشهد هو الأرض اللي كل حاجة بترجع له. */
      go(prev || 'scene', true);
      return true;
    }

    function refresh() { built = build(snap()); c = built.c; h = built.h; render(); }

    render();
    /* ===== THE APP OPENS ON THE OFFICE. ALWAYS. =====
       «أول ما بفتح بيفتح معايا الأول لقطة أقل من ثانية، بيجيب لي الصفحة بتاعت الرسايل… وبعد كده بترجع
       تختفي ويجي المكتب ثلاثي الأبعاد. المفروض ما يجيبش الصفحة دي حتى ولو أقل من ثانية.»
       This block used to read the last page out of localStorage right after the first paint and jump to it
       with a 300 ms retry loop — so a session that ended on «المحادثات» opened on the messages page and
       then got pulled back to the office when the shell decided its route. The saved page is still remembered
       for the back stack; it is simply not a way to open the app. A cold open is the office, first frame. */
    try { localStorage.setItem('mj_v5_route', 'scene'); } catch(e){}
    /* ===== رجوع لآخر صفحة، ورسم النبضة من غير إعادة بناء ===== */
    function presenceTick(){ return false; }
    function restoreRoute(){
      /* NEVER ON OPEN. The saved page is what «رجوع» knows about inside the session, not a starting point:
         restoring it here is exactly the flash of another screen before the office. */
      return false;
    }
    return { go, back, render, refresh, presenceTick, restoreRoute, closePageSettings, get ctx() { return c; }, get data() { return h; }, get route() { return route; } };
  }

  /* the page's skeleton is removed by the first real mount — and, whatever happens, after eight seconds:
     a loading shape must never be able to sit on top of the app forever */
  try {
    var _sk0 = document.getElementById('boot-sk');
    if (_sk0) setTimeout(function(){ try { _sk0.remove(); } catch(e){} }, 8000);
  } catch(e){}

  root.V5UI = { mount, ladderHTML, scrToday, scrDeliv, scrLate, scrDepts, scrDept, scrReports, scrReport, scrPost };
})(window);

/* ===== the conversation header's own controls =====
   #convo is built by the app at runtime, so nothing here may assume the menu exists at load time. The menu is
   created on the first ⋮ press by MOVING the four buttons that were in the header into it — same elements, same
   handlers, one new home — and «رجوع» is pointed at the close button that was always there. */
(function(){
  function ensureMenu(){
    var convo = document.getElementById('convo'); if (!convo) return null;
    var m = document.getElementById('cv-menu');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'cv-menu'; m.className = 'cv-menu hide';
    ['cv-sheetbtn:ملف الموظف','cv-open-list:المشاريع والمحادثات','cv-voicebtn:صوت الموظف','cv-close:إغلاق المحادثة']
      .forEach(function(pair){
        var id = pair.split(':')[0], label = pair.slice(id.length + 1);
        var b = document.getElementById(id);
        if (!b) return;
        b.setAttribute('data-label', label);
        b.classList.remove('ibtn','sm','cv-moved');
        m.appendChild(b);
      });
    /* the rest of WhatsApp's list: they open a «قريب» sheet instead of pretending to work */
    var ICO = {
      search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
      media:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.5" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
      mute:'<path d="M6 9a6 6 0 0 1 12 0v5l2 3H4l2-3z"/><path d="M10 20a2 2 0 0 0 4 0"/><path d="M3 3l18 18"/>',
      timer:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
      theme:'<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/>'
    };
    [['بحث','بحث في المحادثة','search'],['الميديا واللينكات والمستندات','كل اللي اتبعت في المحادثة','media'],
     ['كتم الإشعارات','من غير ما تقطع عليك','mute'],['الرسائل المؤقتة','تختفي بعد مدة','timer'],
     ['ثيم المحادثة','خلفية المحادثة','theme']].forEach(function(row){
      var b = document.createElement('button');
      b.setAttribute('data-soon', row[1]);
      b.setAttribute('data-label', row[0]);
      b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
        'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[row[2]] + '</svg>';
      m.appendChild(b);
    });
    convo.appendChild(m);
    return m;
  }
  document.addEventListener('click', function(e){
    var more = e.target.closest && e.target.closest('#cv-more');
    if (more){
      e.preventDefault(); e.stopPropagation();
      /* ===== الملف، مش ليستة =====
         This used to build a list of buttons out of the header — «ملف الموظف · المشاريع والمحادثات · [a row with no
         label] · إغلاق المحادثة · بحث · الميديا · كتم · الرسائل المؤقتة · تيم المحادثة». Half of it was a promise
         and one row had no label at all. The ⋮ opens the conversation profile now: the person, their work, the
         media, and the settings of this conversation, every row wired. */
      if (window.__chatProfile && window.__chatProfile(window.__cvPerson ? window.__cvPerson() : null)) return;
      var m = ensureMenu(); if (!m) return;
      var open = !m.classList.contains('hide');
      m.classList.toggle('hide', open);
      more.setAttribute('aria-expanded', open ? 'false' : 'true');
      return;
    }
    var mn = e.target.closest && e.target.closest('#cv-menu-btn');
    if (mn){ e.preventDefault(); var mb = document.getElementById('btn-menu'); if (mb) mb.click(); return; }
    var bl = e.target.closest && e.target.closest('#cv-bell');
    if (bl){ e.preventDefault(); var bb = document.getElementById('btn-bell'); if (bb) bb.click(); return; }
    var back = e.target.closest && e.target.closest('#cv-back');
    if (back){
      e.preventDefault();
      var c = document.getElementById('cv-close'); if (c) c.click();
      return;
    }
    /* ===== مكالمة وفيديو: موجودين زي واتساب، ومش شغالين، وبيقولوا كده =====
       محمد طلبهم صريح: يبانوا في الهيدر ولو مش شغالين. زر ذهبي بيفشل أوحش من الاتنين، فالدوسة بتقول
       «قريب» بهدوء ومابتعديش في صمت. */
    var _cvc = e.target.closest && e.target.closest('#cv-call, #cv-vcall');
    if (_cvc){
      e.preventDefault(); e.stopPropagation();
      try { v5toast('المكالمات جاية قريب — لسه مش شغالة', false); } catch(x){}
      return;
    }
    var soon = e.target.closest && e.target.closest('.cv-menu button[data-soon]');
    if (soon){
      e.preventDefault(); e.stopPropagation();
      var sh = document.createElement('div');
      sh.className = 'cv-soon';
      sh.innerHTML = '<div class="card"><b></b><p></p><button type="button">تمام</button></div>';
      sh.querySelector('b').textContent = soon.getAttribute('data-label');
      sh.querySelector('p').textContent = soon.getAttribute('data-soon') + ' — قريب.';
      sh.addEventListener('click', function(ev){ ev.stopPropagation(); sh.remove(); });
      document.body.appendChild(sh);
      var m0 = document.getElementById('cv-menu'); if (m0) m0.classList.add('hide');
      return;
    }
    var m2 = document.getElementById('cv-menu');
    if (m2 && !m2.classList.contains('hide')){
      if (m2.contains(e.target)) { m2.classList.add('hide'); var mm=document.getElementById('cv-more'); if(mm) mm.setAttribute('aria-expanded','false'); }
      else { m2.classList.add('hide'); }
    }
  }, true);
})();

/* the composer: an empty field is the mic, a typed field is the send arrow */
(function(){
  function wire(){
    var inp = document.getElementById('cv-in');
    if (!inp || inp.__typed) return;
    inp.__typed = 1;
    var sync = function(){ document.body.classList.toggle('cv-typing', !!(inp.value || '').trim()); };
    inp.addEventListener('input', sync);
    inp.addEventListener('keyup', sync);
    inp.addEventListener('change', sync);
    sync();
  }
  document.addEventListener('input', function(e){ if (e.target && e.target.id === 'cv-in') wire(); }, true);
  document.addEventListener('click', function(){ setTimeout(wire, 120); }, true);
  if (document.readyState !== 'loading') setTimeout(wire, 400); else document.addEventListener('DOMContentLoaded', wire);
})();
