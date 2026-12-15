/* Majaal office v5 — the screens.
   Self-contained: it renders into its own #v5 root, reads V5.* for every number,
   and touches nothing else on the page. The office canvas stays mounted behind it. */
(function (root) {
  'use strict';
  const U = root.V5.util;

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
    reports:{ t: 'التقارير', sub: 'إيه اللي بيشتغل وإيه اللي محتاج بيانات' }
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
  function scrToday(c, h) {
    const p = h.posts, w = h.waiting, l = h.late;
    let out = '';

    out += '<div class="v5-kpis">' +
      kpi('عناصر خطة النهاردة', p.today, p.total ? 'من ' + p.total + ' في الشهر' : 'مفيش خطة منشورة') +
      kpi('جاهز للنهاردة', p.todayItems.filter(x => U.cardReady(x)).length, p.today ? 'من ' + p.today + ' عنصر' : '—') +
      kpi('مستني منك', w.count, w.scope) +
      (l.trustworthy ? kpi('متأخر', l.lateCount, 'تاسكات عدّت ميعادها') : kpi('متأخر', 'بيتسجل', l.coverageLine)) +
      '</div>';

    /* today's plan */
    out += '<div class="v5-sec">خطة النهاردة<span class="ln"></span><span class="n">' + p.today + '</span></div>';
    if (!p.todayItems.length) {
      out += '<div class="v5-big-empty"><div class="ic">☾</div><div class="t">مفيش حاجة مخططة النهاردة</div>' +
        '<div class="s">الخطة بتيجي من v_post_cards. لو الشهر لسه مش منشور، مفيش صفوف تتحسب.</div></div>';
    } else {
      out += '<div class="v5-rows">' + p.todayItems.map(x => {
        const lad = root.V5.ladder(x, null);
        return '<button class="v5-row" data-go="post:' + esc(x.item_id) + '">' +
          '<span class="main"><span class="t">' + esc(x.title || 'بدون عنوان') + '</span>' +
          '<span class="s">' + esc(root.V5.POST_TYPES[x.item_type] || x.item_type || '') +
          ' · ' + esc(acct(c, x.client_id)) + (U.cardReady(x) ? '' : ' · ناقص: ' + esc(U.cardMissing(x).join(' و '))) + '</span></span>' +
          '<span class="end">' + (U.cardReady(x) ? '<span class="v5-pill ok">جاهز</span>' : '<span class="v5-pill warn">ناقص</span>') + '</span>' +
          '</button>';
      }).join('') + '</div>';
    }

    /* waiting on him */
    out += '<div class="v5-sec">مستني منك<span class="ln"></span><span class="n">' + w.count + '</span></div>';
    if (!w.count) {
      out += '<div class="v5-card"><h3>مفيش حد مستني</h3><div class="why">آخر رسالة في كل محادثة منك، يعني مفيش سؤال واقف عليك.</div></div>';
    } else {
      out += '<div class="v5-card gold"><h3>' + w.count + ' ' + (w.count === 1 ? 'سؤال' : 'أسئلة') + ' مستنياك</h3>' +
        '<div class="why">أقدم واحد ' + esc(w.oldest.name) + '، مستني من ' + esc(U.ago(w.oldest.minutes)) + '. ' +
        '<b>' + esc(w.scope) + '</b>: واتساب مش داخل في الرقم ده لسه.</div>' +
        '<div class="v5-seats" style="margin-top:10px">' + w.list.slice(0, 3).map(x =>
          '<div class="v5-seat"><span class="av">' + esc((x.name || '?').trim().charAt(0)) + '</span>' +
          '<span class="nm"><b>' + esc(x.name) + '</b><span>' + esc(x.text) + '</span></span>' +
          '<span class="st">' + esc(U.ago(x.minutes)) + '</span></div>').join('') +
        '</div></div>';
    }

    /* what needs him, with the way in */
    out += '<div class="v5-sec">تفتح إيه<span class="ln"></span></div>';
    out += '<div class="v5-rows">' +
      row(p.short ? p.short + ' عنصر ناقص في ' + U.fmtMonth(p.month) : 'كل عناصر الشهر جاهزة',
          p.worst ? 'أكتر نوع متأخر: ' + p.worst.label + ' (' + p.worst.total + ')' : 'التوزيع متوازن',
          'report:posts', p.short ? 'warn' : 'ok', 'ناقص') +
      row('التسليمات', h.deliveries.weekReady + ' جاهز من ' + h.deliveries.weekCards + ' الأسبوع ده', 'deliv', '', '') +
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
  function row(t, s, go, cls, pillText) {
    return '<button class="v5-row" data-go="' + esc(go) + '"><span class="main"><span class="t">' + esc(t) + '</span>' +
      '<span class="s">' + esc(s) + '</span></span>' +
      (pillText ? '<span class="end"><span class="v5-pill ' + (cls || 'grey') + '">' + esc(pillText) + '</span></span>' : '') +
      '<span class="arw">‹</span></button>';
  }

  /* ---------- screen: deliveries ---------- */
  function scrDeliv(c, h) {
    const d = h.deliveries;
    let out = '';
    out += '<div class="v5-kpis">' +
      kpi('عناصر الأسبوع', d.weekCards, '7 أيام من ' + U.fmtDay(c.today)) +
      kpi('جاهز', d.weekReady, 'تصميم وكابشن') +
      kpi('ناقص', d.weekShort, 'محتاج شغل') +
      kpi('النهاردة', d.todayItems.length, U.dayName(c.today)) +
      '</div>';

    if (!d.days.length) {
      out += '<div class="v5-big-empty"><div class="ic">☾</div><div class="t">مفيش تسليمات في الأسبوع ده</div>' +
        '<div class="s">الخطة بتقرأ من v_post_cards. لو الشهر مش منشور مفيش صفوف.</div></div>';
    } else {
      d.days.forEach(day => {
        const isToday = day.date === c.today;
        out += '<div class="v5-day"><b>' + esc(isToday ? 'النهاردة' : day.name) + '</b>' +
          '<span>' + esc(U.fmtDay(day.date)) + '</span><span class="ln"></span>' +
          '<span>' + day.ready + '/' + day.items.length + '</span></div>';
        out += '<div class="v5-rows">' + day.items.map(x => {
          const t = x.card.title || 'بدون عنوان';
          const miss = x.missing.length ? 'ناقص: ' + x.missing.join(' و ') : 'جاهز';
          return '<button class="v5-row" data-go="post:' + esc(x.card.item_id) + '" style="flex-direction:column;align-items:stretch;gap:0">' +
            '<span style="display:flex;align-items:center;gap:10px;width:100%">' +
            '<span class="main"><span class="t">' + esc(t) + '</span>' +
            '<span class="s">' + esc(root.V5.POST_TYPES[x.card.item_type] || '') + ' · ' + esc(miss) + '</span></span>' +
            '<span class="end">' + (x.missing.length ? '<span class="v5-pill warn">' + x.missing.length + ' ناقص</span>' : '<span class="v5-pill ok">جاهز</span>') + '</span>' +
            '</span>' + ladderHTML(x.lad) + '</button>';
        }).join('') + '</div>';
      });
    }

    out += '<div class="v5-sec">خطوتين لسه مالهمش مكان<span class="ln"></span></div>';
    out += gapCard('استلمت و اتنشر بيتسجلوا',
      'الخطوة الأولى والتانية والتالتة ليها عمود في الجدول. آخر خطوتين لأ: مفيش <b>ack_at</b> ولا <b>published_at</b> في <b>deliveries</b>، ' +
      'فالسلم بيوقف عند «اتبعت» وبيكمّل بعلامة رمادية. لما يتضاف العمودين، الخطوتين بيشتغلوا من غير أي تغيير في الشاشة.');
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
        kpi('عناصر خطة فاتت', l.latePlan.length, 'نشر ومش جاهز') +
        kpi('أقدم تاسك', l.lateTasks.length ? l.lateTasks[0].days + ' يوم' : 0, '') +
        kpi('مفتوح', l.openCount, 'كل التاسكات') +
        '</div>';
      if (l.lateTasks.length) {
        out += '<div class="v5-sec">تاسكات<span class="ln"></span><span class="n">' + l.lateTasks.length + '</span></div>';
        out += '<div class="v5-rows">' + l.lateTasks.slice(0, 12).map(x => {
          const who = (c.people.find(p => p.id === x.t.person) || {}).name || '—';
          return '<div class="v5-row"><span class="main"><span class="t">' + esc(x.t.title) + '</span>' +
            '<span class="s">' + esc(who) + ' · ' + esc(root.V5.TASK_ST[x.t.status] || x.t.status || '') +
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
    return '<div class="v5-sec">خطة فاتت<span class="ln"></span><span class="n">' + l.latePlan.length + '</span></div>' +
      '<div class="v5-rows">' + l.latePlan.slice(0, 10).map(x =>
        '<button class="v5-row" data-go="post:' + esc(x.card.item_id) + '"><span class="main">' +
        '<span class="t">' + esc(x.card.title) + '</span><span class="s">' +
        esc(root.V5.POST_TYPES[x.card.item_type] || '') + ' · ' + esc(U.fmtDay(x.card.publish_date)) + '</span></span>' +
        '<span class="end"><b style="color:#f0857b">' + x.days + '</b></span></button>').join('') + '</div>';
  }

  /* ---------- screen: departments ---------- */
  function scrDepts(c, h) {
    return h.departments.map(d => {
      const mgr = (c.people.find(p => p.id === d.manager) || {}).name || '';
      return '<button class="v5-row" data-go="dept:' + esc(d.id) + '" style="background:var(--navy2);border:1px solid var(--line);border-radius:16px;margin-bottom:10px;width:100%">' +
        '<span class="main"><span class="t">' + esc(d.name) + (mgr ? ' · ' + esc(mgr) : '') + '</span>' +
        '<span class="s">' + d.seats.length + (d.seats.length === 1 ? ' قاعد' : ' قاعدين') +
        ' · ' + d.open + ' شغل مفتوح' + (d.late == null ? ' · متأخر بيتسجل' : ' · ' + d.late + ' متأخر') +
        ' · ' + d.reportsLive + (d.reportsLive === 1 ? ' تقرير شغال' : ' تقارير شغالة') + '</span></span>' +
        '<span class="arw">‹</span></button>';
    }).join('') || '<div class="v5-big-empty"><div class="t">مفيش أقسام</div><div class="s">departments فاضية</div></div>';
  }

  function scrDept(c, id, h) {
    const d = h.departments.find(x => x.id === id);
    if (!d) return '<div class="v5-big-empty"><div class="t">القسم مش موجود</div></div>';
    let out = '<div class="v5-kpis">' +
      kpi('قاعدين', d.seats.length, '') +
      kpi('شغل مفتوح', d.open, '') +
      (h.late.trustworthy ? kpi('متأخر', d.late, '') : kpi('متأخر', 'بيتسجل', 'ميعاد مش مسجل')) +
      kpi('تقارير شغالة', d.reportsLive, d.reportsNeed ? d.reportsNeed + ' محتاج بيانات' : '') +
      '</div>';

    out += '<div class="v5-sec">القاعدين<span class="ln"></span></div>';
    out += '<div class="v5-card"><div class="v5-seats">' + (d.seats.map(p => {
      const open = c.tasks.filter(t => t.status !== 'done' && t.person === p.id).length;
      const w = h.waiting.list.find(x => x.personId === p.id);
      return '<div class="v5-seat"><span class="av">' + esc((p.name || '?').charAt(0)) + '</span>' +
        '<span class="nm"><b>' + esc(p.name) + '</b><span>' + open + ' شغل مفتوح</span></span>' +
        '<span class="st">' + (w ? '<span class="v5-pill warn">مستني ' + esc(U.ago(w.minutes)) + '</span>' : '') + '</span></div>';
    }).join('') || '<div class="why" style="padding:8px 0">مفيش حد متسجل في القسم ده.</div>') + '</div></div>';

    out += '<div class="v5-sec">تقارير القسم<span class="ln"></span></div>';
    out += '<div class="v5-rows">' + d.reports.map(r =>
      '<button class="v5-row" data-go="report:' + esc(r.id) + '"><span class="main">' +
      '<span class="t">' + esc(r.name) + '</span><span class="s">' + esc(r.sub) + '</span></span>' +
      '<span class="end">' + pill(r.st) + '</span></button>').join('') + '</div>';
    return out;
  }

  /* ---------- screen: reports index ---------- */
  function scrReports(c, h) {
    let out = '';
    h.departments.forEach(d => {
      const reps = root.V5.reportsOf(d.id);
      if (!reps.length) return;
      out += '<div class="v5-sec">' + esc(d.name) + '<span class="ln"></span><span class="n">' +
        reps.filter(r => r.state === 'ready').length + '/' + reps.length + '</span></div>';
      out += '<div class="v5-rows">' + reps.map(r =>
        '<button class="v5-row" data-go="report:' + esc(r.id) + '"><span class="main">' +
        '<span class="t">' + esc(r.name) + '</span><span class="s">' + esc(r.sub) + '</span></span>' +
        '<span class="end">' + pill(r.st) + '</span></button>').join('') + '</div>';
    });
    out += '<div class="v5-note">«بيشتغل» يعني أرقامه بتتحسب من صفوف موجودة النهاردة. «محتاج بيانات» يعني العمود مش موجود.</div>';
    return out;
  }

  /* ---------- screen: one report ---------- */
  function scrReport(c, id, h) {
    const p = h.posts, l = h.late, m = h.money, w = h.waiting;
    if (id === 'posts') {
      let out = '<div class="v5-kpis">' +
        kpi('عناصر ' + U.fmtMonth(p.month), p.total, 'من v_post_cards') +
        kpi('جاهز', p.ready, 'تصميم وكابشن') +
        kpi('ناقص', p.short, '') +
        kpi('النهاردة', p.today, U.dayName(c.today)) +
        '</div>';
      out += '<div class="v5-sec">بالتقسيم<span class="ln"></span></div>';
      out += '<div class="v5-card"><div class="v5-bars">' + p.types.map(t => {
        const pct = t.total ? Math.round(t.ready / t.total * 100) : 0;
        return '<div class="v5-bar"><div class="hd"><span class="n">' + esc(t.label) + '</span>' +
          '<span class="v">' + t.ready + ' جاهز من ' + t.total + '</span></div>' +
          '<div class="tr"><i class="ok" style="width:' + pct + '%"></i></div></div>';
      }).join('') + '</div></div>';
      out += '<div class="v5-sec">اللي جاي<span class="ln"></span></div>';
      out += '<div class="v5-rows">' + p.upcoming.map(x =>
        '<button class="v5-row" data-go="post:' + esc(x.item_id) + '"><span class="main">' +
        '<span class="t">' + esc(x.title) + '</span><span class="s">' + esc(U.fmtDay(x.publish_date)) + ' · ' +
        esc(root.V5.POST_TYPES[x.item_type] || '') + '</span></span><span class="end">' +
        (U.cardReady(x) ? '<span class="v5-pill ok">جاهز</span>' : '<span class="v5-pill warn">ناقص</span>') + '</span></button>').join('') + '</div>';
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
            '<div style="font-size:11.5px;color:var(--mut);margin-top:8px">مفيش عميل متسجل عليه رقم في clients.fee</div>') +
        '</div>';
      out += '<div class="v5-sec">كل عميل<span class="ln"></span></div>';
      out += '<div class="v5-rows">' + m.withFee.map(r =>
        '<div class="v5-row"><span class="main"><span class="t">' + esc(r.name) + '</span>' +
        '<span class="s">' + esc(r.status || '') + '</span></span><span class="end"><b>' + esc(money(r.fee)) + '</b></span></div>').join('') +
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
  function srcNote(table, cols) {
    return '<div class="v5-note">المصدر: <b>' + esc(table) + '</b> · ' + esc(cols) + '</div>';
  }

  /* ---------- screen: post card ---------- */
  function scrPost(c, id, h) {
    const card = c.cards.find(x => x.item_id === id);
    if (!card) return '<div class="v5-big-empty"><div class="t">العنصر مش موجود</div></div>';
    const deliv = root.V5.delivFor(c, card);
    const lad = root.V5.ladder(card, deliv);
    const miss = U.cardMissing(card);
    const dname = U.dayName(card.publish_date);
    let out = '<div class="v5-postcard"><div class="top">' +
      '<span class="type">' + esc(root.V5.POST_TYPES[card.item_type] || card.item_type) + '</span>' +
      '<span class="ttl"><b>' + esc(card.title) + '</b><span>' + esc(dname) + ' ' + esc(U.fmtDay(card.publish_date)) +
      ' · ' + esc(acct(c, card.client_id)) + '</span></span></div>';
    out += '<div class="body">' + ladderHTML(lad) +
      '<div class="who">' +
      '<div><div class="k">التصميم</div><div class="v">' + esc(card.design_status === 'ready' ? 'جاهز' : (card.design_status || 'لسه')) + '</div></div>' +
      '<div><div class="k">الكابشن</div><div class="v">' + esc(card.content_status === 'ready' ? 'جاهز' : (card.content_status || 'لسه')) + '</div></div>' +
      '</div>';
    if (miss.length) out += gapCard('ناقص ' + miss.join(' و '), 'العنصر مش هينشر قبل ما الاتنين يبقوا جاهزين.');
    if (deliv) out += '<div class="v5-note" style="text-align:right;padding:6px 0 0">تسليم: ' + esc(root.V5.DELIV_ST[deliv.status] || deliv.status) + '</div>';
    out += '</div><div class="foot"><span class="grow">' + esc(card.review_decision ? 'مراجعة: ' + card.review_decision : 'لسه ما اتراجعش') +
      '</span></div></div>';
    out += srcNote('v_post_cards', 'item_id, title, item_type, publish_date, design_status, content_status, review_decision');
    return out;
  }

  /* ---------- shell ---------- */
  const SEATS = [
    { k: 'scene',  l: 'المكتب',    ic: '⌂' },
    { k: 'today',  l: 'النهاردة',  ic: '☀' },
    { k: 'deliv',  l: 'التسليمات', ic: '⇪' },
    { k: 'depts',  l: 'المكاتب',   ic: '⌗' },
    { k: 'reports',l: 'التقارير',  ic: '▤' }
  ];

  function build(o) {
    const c = root.V5.ctx(o);
    const h = {
      posts: root.V5.posts(c), deliveries: root.V5.deliveries(c), late: root.V5.late(c),
      waiting: root.V5.waiting(c), money: root.V5.money(c), departments: root.V5.departments(c)
    };
    h.home = root.V5.home(c);
    return { c: c, h: h };
  }

  function mount(opts) {
    const o = opts || {};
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
      if (k === 'dept') { const d = h.departments.find(x => x.id === id); t = d ? d.name : 'قسم'; sub = d ? d.seats.length + ' قاعدين' : ''; }
      if (k === 'report') {
        const rp = root.V5.DEPT_REPORTS.find(x => x.id === id);
        t = rp ? rp.name : 'تقرير'; sub = rp ? rp.sub : '';
      }
      if (k === 'post') {
        const cd = c.cards.find(x => x.item_id === id);
        t = cd ? (root.V5.POST_TYPES[cd.item_type] || 'عنصر') : 'عنصر';
        sub = cd ? U.dayName(cd.publish_date) + ' ' + U.fmtDay(cd.publish_date) : '';
      }
      if (k === 'scene') { t = (o.agency && o.agency.name) || 'مجال'; sub = U.dayName(c.today) + ' ' + U.fmtDay(c.today); }
      return { t, sub, scene: !!base.scene };
    }

    function body(r) {
      const [k, id] = r.split(':');
      if (k === 'today') return scrToday(c, h);
      if (k === 'deliv') return scrDeliv(c, h);
      if (k === 'late') return scrLate(c, h);
      if (k === 'depts') return scrDepts(c, h);
      if (k === 'dept') return scrDept(c, id, h);
      if (k === 'reports') return scrReports(c, h);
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

    function render() {
      const tp = topFor(route);
      const onScene = route === 'scene';
      el.innerHTML =
        '<div class="v5-top' + (onScene ? ' on-scene' : '') + '">' +
          (onScene ? '' : '<button class="v5-back" data-go="' + (route.indexOf(':') > 0 ? 'reports' : 'scene') + '">›</button>') +
          '<div class="grow"><h1>' + esc(tp.t) + '</h1>' + (tp.sub ? '<div class="sub">' + esc(tp.sub) + '</div>' : '') + '</div>' +
          (onScene ? '<button class="v5-act" data-go="today">النهاردة ‹</button>' : '') +
        '</div>' +
        (onScene ? '' : '<div class="v5-scr">' + safeBody(route) + '</div>') +
        '<div class="v5-hud' + (onScene ? ' on' : '') + '">' +
          '<div class="v5-strip">' + h.home.strip.map(s =>
            '<button data-go="' + (s.k === 'today' ? 'today' : s.k === 'wait' ? 'report:replies' : s.k === 'late' ? 'late' : 'report:posts') + '">' +
            '<b class="' + s.cls + (typeof s.v === 'number' ? '' : ' txt') + '">' +
            (typeof s.v === 'number' ? num(s.v) : esc(s.v)) + '</b><span>' + esc(s.l) + '</span></button>').join('') +
          '</div>' +
        '</div>' +
        '<div class="v5-nav">' + SEATS.map(s => {
          const on = route === s.k || (s.k === 'depts' && route.indexOf('dept:') === 0) ||
            (s.k === 'reports' && (route.indexOf('report:') === 0 || route.indexOf('post:') === 0)) ||
            (s.k === 'deliv' && route === 'late');
          return '<button class="' + (on ? 'on' : '') + '" data-go="' + s.k + '">' +
            '<span class="ic">' + s.ic + '</span><span>' + esc(s.l) + '</span>' +
            (s.k === 'today' && h.home.today.waiting ? '<span class="dot">' + h.home.today.waiting + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      el.hidden = false;
    }

    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-go]');
      if (!b) return;
      go(b.getAttribute('data-go'));
    });

    function go(r) {
      route = r || 'scene';
      if (o.onRoute) o.onRoute(route);
      render();
      const sc = el.querySelector('.v5-scr');
      if (sc) sc.scrollTop = 0;
    }

    function refresh() { built = build(snap()); c = built.c; h = built.h; render(); }

    render();
    return { go, render, refresh, get ctx() { return c; }, get data() { return h; }, get route() { return route; } };
  }

  root.V5UI = { mount, ladderHTML, scrToday, scrDeliv, scrLate, scrDepts, scrDept, scrReports, scrReport, scrPost };
})(window);
