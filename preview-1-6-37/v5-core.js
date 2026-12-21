/* Majaal office v5 — data layer.
   No DOM, no fetch, no rendering. It takes the app's own DB object and the
   v_post_cards rows and answers questions about them.
   The rule this file exists to enforce: a number is either computed from real
   rows or it is reported as missing. There is no third state. */
(function (root) {
  'use strict';

  /* ---------------- time ---------------- */
  const pad2 = n => (n < 10 ? '0' : '') + n;
  const iso = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + (offset || 0)); return iso(d); };
  const monthKey = () => iso(new Date()).slice(0, 7);
  const dOnly = v => String(v || '').slice(0, 10);
  const fmtDay = v => { const p = dOnly(v).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : '—'; };
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const dayName = v => { const d = new Date(dOnly(v) + 'T12:00:00'); return isNaN(d) ? '' : DAYS[d.getDay()]; };
  const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const fmtMonth = mk => { const p = String(mk).split('-'); return MONTHS[(Number(p[1]) || 1) - 1] || mk; };
  const mins = (fromMs, nowMs) => Math.max(0, Math.round(((nowMs || Date.now()) - fromMs) / 60000));
  function ago(m, unit) {
    if (m == null) return '—';
    if (m < 1) return 'لسه';
    if (m < 60) return m + ' دقيقة';
    const h = Math.floor(m / 60), d = Math.floor(h / 24);
    if (d >= 1) return d + (d === 1 ? ' يوم' : d === 2 ? ' يومين' : ' أيام');
    return h + (h === 1 ? ' ساعة' : h === 2 ? ' ساعتين' : ' ساعات');
  }

  /* ---------------- enums copied from the app, not invented ---------------- */
  const TASK_ST = { new: 'جديد', doing: 'شغال', review: 'مراجعة', done: 'خلص' };
  const DELIV_ST = { draft: 'مسودة', review: 'مراجعة', approved: 'معتمد', ready: 'تمام', rejected: 'مرفوض', sent: 'اتبعت' };
  const POST_TYPES = { post: 'بوست', story: 'ستوري', reel: 'ريل', report: 'تقرير' };

  /* the five steps he named. The first three have a column behind them today;
     استلمت and اتنشر do not exist anywhere in the schema yet, so they are
     declared with has:false and render as بيتسجل instead of as an empty tick. */
  const STEPS = [
    { k: 'made',  l: 'اتعمل',  has: true,  from: 'card.design_status / card.content_status' },
    { k: 'ready', l: 'تمام',   has: true,  from: 'card.design_status=ready + content_status=ready' },
    { k: 'sent',  l: 'اتبعت',  has: true,  from: 'deliveries.status=sent' },
    { k: 'ack',   l: 'استلمت', has: false, from: 'needs deliveries.ack_at — not in the schema' },
    { k: 'pub',   l: 'اتنشر',  has: false, from: 'needs deliveries.published_at — not in the schema' }
  ];
  const NODATA_FROM = 3;

  /* ---------------- context ---------------- */
  /* His day is Cairo. A count that flips at UTC midnight is wrong every evening after 22:00,
     and the device's own zone is not necessarily his. */
  const CAIRO = 'Africa/Cairo';
  function dayInCairo(ts){
    if (!ts) return '';
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) return String(ts).slice(0, 10);
      const p = new Intl.DateTimeFormat('en-CA', { timeZone: CAIRO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
      return p;
    } catch (e) { return String(ts).slice(0, 10); }
  }

  function ctx(input) {
    const i = input || {};
    const DB = i.DB || {};
    return {
      people: DB.people || [],
      accounts: DB.accounts || [],
      tasks: DB.tasks || [],
      deliveries: DB.deliveries || [],
      depts: mergeDepts(DB),
      deptOf: DB.deptOf || {},
      cards: i.cards || [],
      leads: DB.leads || [],
      roleKey: i.roleKey || '',
      me: i.me || null,
      now: i.now || Date.now(),
      today: i.today || dayInCairo(new Date()),
      month: i.month || monthKey(),
      /* the app's own test for "he wrote it". Reused, never re-invented. */
      isMine: i.isMine || defaultIsMine(i.me || null),
      /* READ IS PER PERSON (message_reads). Without this the screens fell back to the shared read_at column,
         which says «read» for a message the viewer has never opened — the count was 0 while two threads were
         unread. */
      isRead: typeof i.isRead === 'function' ? i.isRead : null,
      /* MY conversations, as the app defines them (a shared thread, and this account may talk to them). The
         conversations screen asks this instead of drawing the office roster. */
      visiblePeople: typeof i.visiblePeople === 'function' ? i.visiblePeople : null,
      /* ===== THE PRESENCE ANSWER WAS BEING DROPPED HERE =====
         The app hands statusOf() in, the screens ask `c.statusOf`, and this object — the only thing the screens
         ever see — never carried it. So `r.online` was false on every row of every screen for every account: the
         green dot, «فاتحين دلوقتي» and «أون لاين» were all reading a function that was not there. One line, and
         the dot means what it says. */
      statusOf: typeof i.statusOf === 'function' ? i.statusOf : null,
      presenceOf: typeof i.presenceOf === 'function' ? i.presenceOf : null,
      /* has the first read of the office come back, and when was this person last here */
      chatsReady: typeof i.chatsReady === 'function' ? i.chatsReady : null,
      lastSeenOf: typeof i.lastSeenOf === 'function' ? i.lastSeenOf : null
    };
  }
  function defaultIsMine(me) {
    return function (m) {
      if (!m) return false;
      if (m.author && me && me.username) return m.author === me.username;
      if (m.senderId && me && me.id) return m.senderId === me.id;
      return m.who === 'me';
    };
  }

  /* only for the case where the departments table has not loaded at all: the five rows it holds on 15/12.
     The list itself is the table, never this. */
  const FALLBACK_DEPTS = [
    { id: 'ops',      name: 'التشغيل',        manager: null },
    { id: 'dev',      name: 'التطوير',        manager: null },
    { id: 'sales',    name: 'المبيعات',       manager: null },
    { id: 'accounts', name: 'الحسابات',       manager: null },
    { id: 'hr',       name: 'الموارد البشرية', manager: null }
  ];

  /* The departments table is the list: five rows on 15/12 (ops, dev, sales, accounts, hr), one manager each.
     The manager column is manager_employee_id, an employees.id, and employees.department_id points back at
     departments.id — same key space, direct equality, nothing derived from a role label. An earlier version
     of this file built the list out of employees.dept (six values incl. creative and perf), which showed him
     a structure his office does not have; that is gone. */
  function mergeDepts(DB){
    const rows = (DB && DB.depts) || [];
    if (rows.length) {
      /* the departments table is the list, and its manager column is manager_employee_id */
      return rows.filter(d => d && d.id).map(d => ({
        id: d.id, name: d.name || d.id,
        manager: d.manager_employee_id || d.manager || null,
        hasRow: true
      }));
    }
    /* nothing loaded yet: fall back to the departments people actually sit in, never to a role label */
    const seen = [];
    ((DB && DB.people) || []).forEach(p => {
      const k = p.department_id || p._dept || ((DB.deptOf || {})[p.id]) || '';
      if (k && seen.indexOf(k) === -1) seen.push(k);
    });
    if (!seen.length) return FALLBACK_DEPTS;
    return seen.map(id => ({ id: id, name: id, manager: null, hasRow: false }));
  }

  /* ---------------- post cards ---------------- */
  /* one rule for both answers: a card is ready when nothing is missing, so the row and every counter that
     counts rows can never disagree again */
  const cardReady = c => !!(c && cardMissing(c).length === 0);
  const cardStarted = c => !!(c && (c.design_status || c.content_status));
  /* ===== THE ROW CANNOT SAY «ناقص: كابشن» OVER THREE CAPTIONS =====
     The count was read off `content_status`, a column that is not written for every card, so a post whose three
     captions were sitting right there under the row was still counted as missing its caption — and every number
     on the screen that counts from this list inherited the lie. The captions decide when they exist; the column
     is only the fallback for a card that carries no caption data at all. A story is the documented exception:
     it has no caption to be missing. */
  const cardMissing = c => {
    if (!c) return [];
    const out = [];
    if (c.design_status !== 'ready') out.push('تصميم');
    const caps = (c.captions && typeof c.captions === 'object' && !Array.isArray(c.captions)) ? c.captions : null;
    const has = function(k){
      const v = caps && caps[k];
      if (!v) return false;
      return !!(typeof v === 'string' ? v.trim() : String(v.text || '').trim());
    };
    const three = !!(caps && ['facebook', 'instagram', 'tiktok'].every(has));
    const isStory = /story|ستوري/i.test(String(c.item_type || '') + ' ' + String(c.type_label || ''));
    if (!isStory && !three && c.content_status !== 'ready') out.push('كابشن');
    return out;
  };

  function posts(c, mk) {
    const month = mk || c.month;
    const list = c.cards.filter(x => dOnly(x.publish_date).slice(0, 7) === month);
    const byType = {};
    list.forEach(x => {
      const k = x.item_type || 'post';
      (byType[k] = byType[k] || { key: k, label: POST_TYPES[k] || k, total: 0, ready: 0 })
        .total++;
      if (cardReady(x)) byType[k].ready++;
    });
    const types = Object.keys(byType).map(k => byType[k]).sort((a, b) => b.total - a.total);
    const todays = list.filter(x => dOnly(x.publish_date) === c.today);
    const upcoming = list
      .filter(x => dOnly(x.publish_date) >= c.today)
      .sort((a, b) => dOnly(a.publish_date).localeCompare(dOnly(b.publish_date)) || (Number(a.item_no) || 0) - (Number(b.item_no) || 0));
    const worst = types.filter(t => t.ready === 0).sort((a, b) => b.total - a.total)[0] || null;
    return {
      month, list, types,
      total: list.length,
      ready: list.filter(cardReady).length,
      short: list.filter(x => !cardReady(x)).length,
      today: todays.length,
      todayItems: todays,
      upcoming: upcoming.slice(0, 4),
      worst,
      /* coverage: a type with nothing ready is the sentence he needs */
      headline: !list.length ? 'مفيش خطة منشورة للشهر ده'
        : worst ? ('كل اللي مستني في ' + worst.label + ' — ' + worst.total + ' عنصر ومفيش واحد تمام')
        : (list.filter(cardReady).length + ' من ' + list.length + ' تمام')
    };
  }

  /* ---------------- captions ----------------
     One object on the item, keyed by platform. `text` is the whole paste-ready caption,
     hashtags and emoji included; that string and nothing else goes to the clipboard.
     Platform limits are the figures each platform published, checked November 2026:
     Instagram 2,200 characters, TikTok 2,200 UTF-16 units. Facebook publishes no
     caption figure, so the card shows a count with no limit rather than inventing one. */
  const PLATFORMS = [
    { k: 'facebook',  l: 'فيسبوك',   limit: null, unit: 'char' },
    { k: 'instagram', l: 'إنستجرام', limit: 2200, unit: 'char' },
    { k: 'tiktok',    l: 'تيك توك',  limit: 2200, unit: 'utf16' }
  ];
  const PLATFORM = PLATFORMS.reduce((m, p) => (m[p.k] = p, m), {});

  /* TikTok counts UTF-16 units, so an emoji weighs 2 there and 1 on Instagram.
     String.length in JS is already UTF-16 units; Array.from counts code points. */
  function countFor(platform, text) {
    const t = String(text || '');
    return (PLATFORM[platform] && PLATFORM[platform].unit === 'utf16') ? t.length : Array.from(t).length;
  }

  /* has the item got an image at all: this is the delivery blocker, not readiness */
  function hasImage(card) {
    return !!(card && (card.design_id || card.current_file_name || card.current_file_path));
  }

  /* ===== A CAPTION IS PASTED INTO FACEBOOK, NOT RENDERED AS MARKDOWN =====
     The rows carry `**bold**`, and the card printed the stars: «**نص البوست: ...**» on the delivery card and in
     the copied text that goes to the client. The words are kept exactly as written in the row; the markers are
     dropped on the way to the screen and to the clipboard. */
  function plainCaption(t){
    let x = String(t || '');
    x = x.replace(/\*\*([^*]+)\*\*/g, '$1');
    x = x.replace(/__([^_]+)__/g, '$1');
    x = x.replace(/~~([^~]+)~~/g, '$1');
    x = x.replace(/`([^`]+)`/g, '$1');
    x = x.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');
    x = x.replace(/^\s{0,3}#{1,6}\s+/gm, '');
    x = x.replace(/\*([^*\n]+)\*/g, '$1');
    /* ===== A MARKER WITH NO PARTNER IS STILL A MARKER =====
       A preview can hold `**` that was never closed — the row itself is a fragment, and the pair rule above only
       matches a matched pair. Whatever is left of the syntax goes: «**ستوري ٢٠/١٢ …» was still on his screen after
       the first pass. */
    x = x.replace(/\*\*/g, '').replace(/~~/g, '').replace(/`/g, '');
    x = x.replace(/(^|\s)\*(?=\S)/g, '$1').replace(/(^|\s)_(?=\S)/g, '$1');
    return x;
  }
  function captionsOf(card) {
    const raw = (card && card.captions && typeof card.captions === 'object') ? card.captions : null;
    const out = {};
    PLATFORMS.forEach(p => {
      const v = raw ? raw[p.k] : null;
      let text = '', tags = [];
      if (typeof v === 'string') text = v;
      else if (v && typeof v === 'object') { text = String(v.text || ''); tags = Array.isArray(v.hashtags) ? v.hashtags : []; }
      text = plainCaption(text);
      if (!text.trim()) return;
      out[p.k] = {
        platform: p.k, label: p.l, limit: p.limit,
        text: text, hashtags: tags,
        count: countFor(p.k, text),
        over: !!(p.limit && countFor(p.k, text) > p.limit)
      };
    });
    return out;
  }

  /* ---------------- ladder ---------------- */
  /* the preview of a message: no internal ids, no cut mid-word, and an ellipsis when it is cut */
  function previewText(t){
    /* ===== NO STARS IN A PREVIEW =====
       The delivery rows carry markdown (`**ستوري ٢٠/١٢ — …**`), and the list printed the stars raw: «**ستوري …»
       on his screen. The markers are dropped on the way to the preview, with the same stripper the card uses for a
       caption, so what he reads in the list is what the message says. */
    let src = String(t || '');
    try { src = plainCaption(src); } catch(e){}
    const s = src.replace(/\s*\(pi-[0-9a-f]{4,}\)/gi, '').replace(/\s+([.،؛:!؟])/g, '$1')
      .replace(/\s{2,}/g, ' ').trim();
    if (s.length <= 80) return s;
    const cut = s.slice(0, 80), sp = cut.lastIndexOf(' ');
    return (sp > 40 ? cut.slice(0, sp) : cut) + '…';
  }

  function ladder(card, deliv) {
    let step = -1;
    if (cardStarted(card)) step = 0;
    if (cardReady(card)) step = 1;
    if (deliv && (deliv.status === 'sent')) step = 2;
    /* steps 3 and 4 stay unreachable on purpose: no column to read */
    return { step, steps: STEPS, nodataFrom: NODATA_FROM };
  }

  /* ---------------- deliveries ---------------- */
  function delivFor(c, card) {
    if (!card) return null;
    return c.deliveries.find(d => d.taskId && d.taskId === card.item_id)
        || c.deliveries.find(d => d.id && d.id === card.item_id)
        || null;
  }
  function dayItems(c, isoDay) {
    return c.cards
      .filter(x => dOnly(x.publish_date) === isoDay)
      .sort((a, b) => (Number(a.item_no) || 0) - (Number(b.item_no) || 0))
      .map(card => ({ card, deliv: delivFor(c, card), lad: ladder(card, delivFor(c, card)), missing: cardMissing(card) }));
  }
  function deliveries(c) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = day(i);
      const items = dayItems(c, d);
      if (items.length) days.push({ date: d, name: dayName(d), items, ready: items.filter(x => cardReady(x.card)).length });
    }
    const weekCards = days.reduce((n, d) => n + d.items.length, 0);
    const weekReady = days.reduce((n, d) => n + d.ready, 0);
    return {
      days,
      todayItems: (days.find(d => d.date === c.today) || { items: [] }).items,
      weekCards, weekReady,
      weekShort: weekCards - weekReady,
      /* the two stages with no data behind them, stated once, plainly */
      unrecorded: ['استلمت', 'اتنشر']
    };
  }

  /* ---------------- late work ----------------
     Two different things are late and they are not interchangeable:
       a task whose tasks.due has passed, and a post whose approval deadline has passed.
     The approval deadline is the app's own rule (deadlineOf): publish_date UTC midnight
     minus 48 hours, late when that has passed and the item is not approved. Same source,
     same rule, so this number and the app's own alert can never disagree. */
  function cairoWallMs(nowMs) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      }).formatToParts(new Date(nowMs || Date.now()));
      const g = k => Number((parts.find(p => p.type === k) || {}).value);
      return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second'));
    } catch (e) { return Date.now(); }
  }
  function spanAr(ms) {
    const h = Math.floor(Math.abs(ms) / 3600000), d = Math.floor(h / 24), hh = h % 24;
    return d ? (d + ' يوم' + (hh ? ' و' + hh + ' ساعة' : '')) : (hh + ' ساعة');
  }
  function approvalLate(cards, nowMs) {
    const now = cairoWallMs(nowMs);
    const out = [];
    (cards || []).forEach(r => {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(r.publish_date || ''));
      if (!m) return;
      const due = Date.UTC(+m[1], +m[2] - 1, +m[3]) - 48 * 3600 * 1000;
      const left = due - now;
      if (left <= 0 && r.review_decision !== 'approved') out.push({ card: r, left: left });
    });
    return out.sort((a, b) => a.left - b.left);
  }

  /* a task is open when it is neither finished nor cancelled (same rule as the app's isOpen) */
  const openT = t => !!t && t.status !== 'done' && t.status !== 'canceled';
  /* ---------------- late work ---------------- */
  function late(c) {
    const open = c.tasks.filter(openT);
    const withDue = open.filter(t => dOnly(t.due));
    const lateTasks = withDue
      .filter(t => dOnly(t.due) < c.today)
      .map(t => ({ t, days: Math.round((new Date(c.today) - new Date(dOnly(t.due))) / 86400000) }))
      .sort((a, b) => b.days - a.days);
    const latePlan = approvalLate(c.cards, c.now).map(x => ({ card: x.card, left: x.left, span: spanAr(x.left) }));
    const coverage = open.length ? withDue.length / open.length : 1;
    return {
      openCount: open.length,
      withDue: withDue.length,
      lateTasks, latePlan,
      lateCount: lateTasks.length,
      planCount: latePlan.length,
      /* below half the open tasks carrying a due date the report cannot claim
         "everything is on time", so it says بيتسجل and shows the coverage */
      trustworthy: coverage >= 0.5,
      coverage,
      coverageLine: withDue.length + ' تاسكات من ' + open.length + ' عندها ميعاد'
    };
  }

  /* One figure he can act on, and a second line that says what is inside it.
     A bare «0 متأخر» is impossible while any approval is past its date: the total carries
     both, and when the task half cannot be counted the second line says so. */
  function lateFigure(l) {
    const plan = l.latePlan.length;
    if (!l.trustworthy && !plan) return { v: 'بيتسجل', sub: l.coverageLine, cls: 'w' };
    const taskN = l.trustworthy ? l.lateCount : 0;
    const total = taskN + plan;
    return {
      v: total,
      sub: (l.trustworthy ? taskN + ' تاسك' : 'تاسك بيتسجل') + ' · ' + plan + ' اعتماد',
      cls: total ? 'r' : 'k'
    };
  }

  /* ---------------- every conversation, in one place ----------------
     One row per person, built from the same chat rows every other screen reads: the last thing said,
     who said it, and whether it is waiting on him. No second thread, no separate store. */
  function chats(c) {
    /* HIMSELF IS NOT A CONVERSATION. His own row was drawn in this list as «محمد عثمان · مفيش رسائل» — the same
       mistake he reported in the office panel, in a second surface that had never been given the filter. */
    const _myPid = String((c.me && c.me.personId) || '');
    /* ===== THE LIST IS MY CONVERSATIONS, NOT THE OFFICE ROSTER =====
       It was built from every person in the office, so an account saw twenty-two people it had never spoken to and
       every tap answered «مش مسموح». The app hands in its own answer — a person I share a thread with, and one this
       account may talk to — and this screen uses it when it is there. The roster stays what the floor draws; it is
       also where a NEW conversation starts. */
    let _mine = null;
    try { if (typeof c.visiblePeople === 'function') _mine = c.visiblePeople(); } catch(e){ _mine = null; }
    /* ===== قايمة فاضية مش معناها إن مفيش محادثات =====
       `visiblePeople()` answering [] (no threads loaded yet, a rule that could not be computed) was taken as an
       allow-list of nobody: `_okIds` became `{}`, every person failed `_okIds[id]`, and the whole chats list came
       back empty — three cards with dashes and nothing behind any of them. An empty answer is not a filter; the
       roster is used instead, and the per-person rules still apply to each row. */
    const _allow = (Array.isArray(_mine) && _mine.length) ? _mine : null;
    const _okIds = _allow ? {} : null;
    if (_allow) _allow.forEach(x => { if (x && x.id) _okIds[String(x.id)] = 1; });
    /* ===== A ROW THAT OPENS ON NOTHING IS NOT A CONVERSATION =====
       A thread with no messages drew a row saying «مفيش رسائل» that opened a blank screen — the general room did it
       to everybody. It is dropped here, with one exception: a conversation this session just started, which is on
       screen because he is in it. The roster behind «محادثة جديدة» is what starts the rest. */
    const _started = (typeof window !== 'undefined' && window.__startedPids) || {};
    const _msgCount = p => (Array.isArray(p && p.chat) ? p.chat.filter(m => m && m.who !== 'sys').length : 0);
    /* ===== A COLLEAGUE WITH NO MESSAGES IS STILL A COLLEAGUE =====
       `_msgCount(p) > 0` dropped every person he had never written to — which on a fresh account is everybody, and on
       his own account was «الناس اللي بعت لهم رسائل هم اللي ظاهرين عندي». A HUMAN is listed whether or not a thread
       exists; an agent still needs one, or the list fills with eighteen robots nobody has spoken to. */
    const _isBot = function(p){ try { const k = String((p && (p._kind || p.kind)) || '').toLowerCase(); return k === 'ai' || k === 'virtual'; } catch(e){ return false; } };
    /* ===== THE LIST READS THE SAME ANSWER THE APP GIVES =====
       `visiblePeople()` was only used as an allow-list, and the rows themselves came from the people array the app
       handed in when the screen was mounted — so a conversation created after that (a group, a thread started from
       the picker) was allowed and still absent. When the app gives its own list, that list IS the source. */
    const _src = _allow ? _allow : (c.people || []);
    const _people = _src.filter(p => p && !(_myPid && String(p.id) === _myPid) &&
      (!_okIds || _okIds[String(p.id)]) && (_msgCount(p) > 0 || _started[String(p.id)] || !_isBot(p)));
    const rows = _people.map(p => {
      const list = (p.chat || []).filter(m => m && m.who !== 'sys');
      const last = list[list.length - 1] || null;
      const ts = last ? (Number(last.ts) || Date.parse(last.ts) || 0) : 0;
      return {
        personId: p.id, name: p.name, role: p.role || '', roleAr: p.role_ar || (p.data && p.data.role_ar) || '',
        /* HUMAN OR VIRTUAL, read from the employee row itself. The split must not ask a different array
           whether somebody is real — that is how it ended up filtering an empty one. */
        /* ===== الفريق والفريق الذكي: كل كارت بيعدّ ناسه هو =====
           `_kind` على الموظف مش enumerable، فأي نسخة من الصف بتضيّعه، وساعتها كل الصفوف بتتحسب
           «ناس» — والنتيجة إن الفريق يقول 9 مستنيين رد والفريق الذكي يقول نفس الـ9 (تسعة الاتنين
           واحد). لو النوع مش معانا، بنسأل التطبيق نفسه (isAi) بدل ما نفترض إنه بشري. */
        kind: String(p._kind || p.kind || '').trim().toLowerCase() ||
              ((function(){ try { return (typeof c.isAi === 'function' && c.isAi(p.id)) ? 'ai' : 'human'; } catch(e){ return 'human'; } })()),
        dept: p.department_id || p._dept || '',
        /* THE PREVIEW SAYS WHEN IT IS A PREVIEW. It used to be a bare 80-character slice, so a
           sentence written by an employee arrived in the list cut mid-word with nothing to show it had
           been cut — «أداة ت» was the visible symptom, and the parent chain proved there was no CSS
           clipper anywhere: the cut happens here, when the row is built. It now stops on a word
           boundary and ends with an ellipsis. Internal post ids are dropped on the way, because
           «(pi-9c12d568)» in a sentence to the boss reads as a debug screen. */
        /* IS HE HERE RIGHT NOW. presence is a beat in a table, not a guess from the last message: an employee who
           is sitting in the office but has not written yet is online and must sort above someone who wrote an
           hour ago and left. Handed in by the app (c.presenceOf) because presence lives in the office layer. */
        /* ===== من statusOf بس ===== */
        online: !!(function(){ try { return c.statusOf ? c.statusOf(p.id).online : (c.presenceOf && c.presenceOf(p.id)); } catch(e){ return false; } })(),
        /* ===== «آخر ظهور» للسكرينات اللي بتعدّ اللي هنا =====
           اللي خرج من المكتب كان بيتشال من الليستة بالكامل، فالتاب يقول «أون لاين» ويبان فاضي وهو عنده زمايل
           شافهم من خمس دقايق. السطر ده بيدي الشاشة اللي تقوله: هو مش هنا دلوقتي، وآخر مرة كان هنا امتى. */
        seen: (function(){ try {
          const k = String(p._kind || p.kind || '').trim().toLowerCase();
          if (k === 'group' || k === 'ai' || k === 'virtual') return '';
          return (typeof c.lastSeenOf === 'function') ? String(c.lastSeenOf(p) || '') : '';
        } catch(e){ return ''; } })(),
        working: !!(function(){ try { return c.statusOf ? !!c.statusOf(p.id).working : false; } catch(e){ return false; } })(),
        text: last ? previewText(last.text) : '',
        hasFile: !!(last && last.filePath), minutes: ts ? mins(ts, c.now) : null,
        mine: last ? !!c.isMine(last) : null,
        /* ===== «مستني ردك» معناها لسه مفتوحة، مش «آخر رسالة منهم» =====
           كان بيسأل سؤال واحد: آخر رسالة منهم؟ فالاسم يفضل في العدّاد بعد ما يفتح المحادثة ويقراها —
           وهو ده اللي شافه: «فتحت الرسالة، مردّيتش، المفروض مايقولش مستني ردك». بقى نفس الـpredicate
           بتاع unread تحت بالحرف، عشان الرقمين مايختلفوش على نفس الشاشة. */
        /* ===== ONE SOURCE FOR «مقروء» =====
           `messages.read_at` is a second truth: it is written by some paths and not others, so a row could be read
           and still count. The reads table (message_reads, through `isRead`) is the answer, and a missing answer
           means «not read» — never «read, because some other column had a date in it». */
        waiting: last ? (!c.isMine(last) && !(c.isRead ? c.isRead(last) : false)) : false,
        count: list.length,
        /* WHAT HE HAS NOT READ. Same predicate the badges use in the office: inbound, and no read_at on
           the row. read_at is written when a conversation is OPENED, so this falls the moment he reads,
           and it is per conversation, both kinds, no separation. */
        /* UNREAD IS PER PERSON. messages.read_at is one shared timestamp, so it said «read» for a message the
           viewer had never opened. The app hands in isRead(), which asks message_reads for this person. */
        unread: list.filter(m => m && !c.isMine(m) && !(c.isRead ? c.isRead(m) : false)).length
      };
    });
    /* THE ORDER HE ASKED FOR, in his words: the ones waiting on him at the top with a mark, the newest of
       those first; then the ones he has answered, oldest conversation first, so replying to one drops it
       below the waiting block immediately. People he has never written to come last, because there is
       nothing to order them by. */
    const ageOf = r => (r.minutes == null ? 1e9 : r.minutes);   /* not `mins`: that name is the module's own helper */
    /* HIS ORDER, AND IT IS FINALLY SUPPORTED BY THE DATA: unread first (newest unread on top), then the ones
       waiting on an answer, then everything else. A thread leaves the top when he OPENS it — that is a row in
       message_reads — and comes back the moment a new message arrives in it. */
    const newestUnread = r => r.unread > 0 ? ageOf(r) : 1e9;
    /* ===== THE ORDER HE SAID OUT LOUD (19 Dec, on the team screen) =====
       «أون لاين وعنده رسالة الأول، وبعدين أون لاين، وبعدين اللي بعت ومش أونلاين، والباقي بالأحدث».
       Four tiers, one comparator, and the unread count is no longer its own top tier — a person who wrote and is
       here outranks a person who wrote and left, which is what the mockup shows. */
    const tier = r => (r.online && r.waiting) ? 0 : r.online ? 1 : (r.waiting || r.unread > 0) ? 2 : 3;
    /* ===== A LIST MUST NOT REORDER WITHOUT NEW DATA =====
       «أوبريشن السوشيال ميديا بتطلع وتنزل لوحدها»: the comparator answered 0 for every tie — and most of his groups
       tie, because their last message is the same minute — so the underlying array order decided, and that order
       changes between renders. Newest last message first, then a key that never changes: the row's own id. */
    rows.sort((a, b) => {
      const ta = tier(a), tb = tier(b);
      if (ta !== tb) return ta - tb;
      const d = ageOf(a) - ageOf(b);
      if (d) return d;
      const ia = String(a.id || ''), ib = String(b.id || '');
      return ia < ib ? -1 : (ia > ib ? 1 : 0);
    });
    /* ===== هل في بيانات تحت الأرقام دي؟ =====
       الشاشة بترسم الأرقام أول ما تتركّب، وأول قراءة للبيانات بترجع بعدها. الرقم قبل القراءة مش صفر — هو «مش
       عارف»، وقوله «0» هو اللي خلّى محمد يقعد ساعتين على «صفر جروبات» وعنده ستة. */
    const _ready = (typeof c.chatsReady === 'function') ? !!c.chatsReady() : true;
    return { ready: _ready, rows, total: rows.length, started: rows.filter(r => r.count).length,
             waiting: rows.filter(r => r.waiting).length,
             unread: rows.filter(r => r.unread > 0).length,
             unreadMsgs: rows.reduce((n, r) => n + r.unread, 0) };
  }

  /* ---------------- waiting on him ---------------- */
  function waiting(c) {
    const out = [];
    c.people.forEach(p => {
      const chat = (p.chat || []).filter(m => m && m.who !== 'sys');
      if (!chat.length) return;
      const last = chat[chat.length - 1];
      if (c.isMine(last)) return;             /* he spoke last: it is on them */
      const ts = Number(last.ts) || Date.parse(last.ts) || 0;
      if (!ts) return;
      out.push({
        personId: p.id, name: p.name, role: p.role,
        since: ts, minutes: mins(ts, c.now),
        text: String(last.text || '').slice(0, 90),
        sys: !!last.taskId
      });
    });
    out.sort((a, b) => b.minutes - a.minutes);
    return {
      count: out.length,
      oldest: out[0] || null,
      list: out,
      /* what the number is and is not, in his words */
      scope: 'أسئلة التطبيق بس'
    };
  }

  /* ---------------- money ---------------- */
  function money(c) {
    const rows = c.accounts.map(a => ({
      id: a.id, name: a.name, fee: Number(a.fee) || 0,
      status: a.status || '', platforms: a.platforms || []
    })).sort((a, b) => b.fee - a.fee);
    const withFee = rows.filter(r => r.fee > 0);
    return {
      rows, withFee,
      total: withFee.reduce((n, r) => n + r.fee, 0),
      noFee: rows.filter(r => !r.fee).length,
      label: 'المتعاقد عليه',
      /* the honest footer: this is what is agreed, not what came in */
      note: 'أرقام التعاقد بس. التحصيل والمصروف محتاجين جدولين مش موجودين.'
    };
  }

  /* ---------------- departments ---------------- */
  const DEPT_REPORTS = [
    { id: 'posts',   dept: 'ops',      name: 'تقرير البوستات',      sub: 'التمام والناقص في خطة الشهر',      state: 'ready' },
    { id: 'deliv',   dept: 'ops',      name: 'تقرير التسليمات',      sub: 'إيه اللي اتبعت وإيه اللي لسه',     state: 'ready' },
    { id: 'late',    dept: 'ops',      name: 'تقرير الشغل المتأخر',  sub: 'تاسكات عدّت ميعادها',              state: 'ready' },
    { id: 'replies', dept: 'ops',      name: 'تقرير ردودي',          sub: 'وقت ردك على أسئلة الفريق',         state: 'new' },
    { id: 'media',   dept: 'ops',      name: 'تقرير المصروف الإعلامي', sub: 'محتاج ميزانية لكل حملة',         state: 'need' },
    { id: 'money',   dept: 'accounts', name: 'تقرير الفلوس',         sub: 'المتعاقد عليه لكل عميل',           state: 'partial' },
    { id: 'collect', dept: 'accounts', name: 'تقرير التحصيل',        sub: 'المستحق والمدفوع',                 state: 'need' },
    { id: 'expenses', dept: 'accounts', name: 'تقرير المصروفات',     sub: 'محتاج تسجيل المصاريف',             state: 'need' },
    { id: 'devwork', dept: 'dev',      name: 'تقرير شغل التطوير',    sub: 'نفس محرك المتأخرات مفلتر',         state: 'ready' },
    { id: 'sales',   dept: 'sales',    name: 'تقرير المبيعات',       sub: 'محتاج صفقات بأرقام',               state: 'need' },
    { id: 'leads',   dept: 'sales',    name: 'تقرير العملاء المحتملين', sub: 'الليدز اللي دخلت',              state: 'ready' }
  ];
  const REPORT_STATE = {
    ready:   { l: 'بيشتغل',  c: 'ok' },
    partial: { l: 'جزئي',    c: 'warn' },
    new:     { l: 'جديد',    c: 'new' },
    need:    { l: 'محتاج بيانات', c: 'grey' }
  };
  function reportsOf(deptId) {
    return DEPT_REPORTS.filter(r => r.dept === deptId)
      .map(r => Object.assign({}, r, { st: REPORT_STATE[r.state] || REPORT_STATE.need }));
  }

  /* The department -> reports mapping is the static table DEPT_REPORTS below. If it ever moves to
     data, it would come from a report catalog keyed by dept id (a reports table with dept, name,
     source_table and state); nothing else in this file would need to change. */
  function departments(c) {
    /* one rule for the late number everywhere: if the due dates do not cover half the
       open tasks, no screen gets to print a confident late count. */
    const openAll = c.tasks.filter(openT);
    const dueAll = openAll.filter(t => dOnly(t.due));
    const canCountLate = openAll.length ? (dueAll.length / openAll.length) >= 0.5 : true;
    return c.depts.map(d => {
      /* employees.department_id = departments.id, the same key space: direct equality, no translation */
      const seats = c.people.filter(p => (p.department_id || p._dept || c.deptOf[p.id] || '') === d.id);
      const open = c.tasks.filter(t => openT(t) && seats.some(s => s.id === t.person));
      const lateN = open.filter(t => dOnly(t.due) && dOnly(t.due) < c.today).length;
      const reps = reportsOf(d.id);
      const ids = seats.map(s => s.id);
      const mine = c.tasks.filter(t => ids.indexOf(t.person) > -1);
      /* done today means done on HIS day: a timestamp is converted to the Cairo date, not sliced.
         If no task in the office carries a completion time at all, the number is not computed —
         it reads «بيتسجل» rather than a confident zero. */
      const anyDone = c.tasks.some(t => t.done_at || t.closed_at);
      const doneToday = anyDone ? mine.filter(t => t.status === 'done' &&
        dayInCairo(t.done_at || t.closed_at || '') === c.today).length : null;
      const dueToday = mine.filter(t => openT(t) && dOnly(t.due) === c.today).length;
      return {
        id: d.id, name: d.name, manager: d.manager || null, hasRow: d.hasRow !== false,
        seats, seated: seats.filter(s => s.deskId).length, open: open.length, late: canCountLate ? lateN : null, lateCounted: canCountLate,
        today: { done: doneToday, due: dueToday, late: canCountLate ? lateN : null, doneCounted: anyDone },
        current: seats.map(s => {
          const t = mine.filter(x => openT(x) && x.person === s.id)[0];
          return { personId: s.id, title: t ? String(t.title || '') : '' };
        }),
        reports: reps,
        reportsLive: reps.filter(r => r.state === 'ready').length,
        reportsNeed: reps.filter(r => r.state === 'need').length
      };
    });
  }

  /* ---------------- home ---------------- */
  function home(c) {
    const p = posts(c), w = waiting(c), l = late(c), lateFig = lateFigure(l);
    return {
      posts: p, waiting: w, late: l, lateFigure: lateFig,
      today: {
        cards: p.today,
        waiting: w.count,
        late: l.trustworthy ? l.lateCount : null,
        lateTotal: lateFig.v,
        lateFigure: lateFig,
        sent: c.deliveries.filter(d => d.status === 'sent' && dOnly(d.date) === c.today).length
      },
      /* «متأخر» left the strip: it counted rows that are not finished, and a figure about work he cannot open is
         not a figure he can act on. The strip says what today holds and what is waiting for him; what is late and
         unfinished is named, row by row, in «ناقص». */
      missingN: p.short || 0,
      /* ===== FOUR CELLS, RIGHT TO LEFT, AS HE PICKED THEM =====
         ناقص · مستني منك · تمام · الخطة. «تمام» is what actually went out today, «الخطة» is what the day holds.
         The array order is the on-screen order in RTL: the first entry is the rightmost cell. */
      /* ===== FOUR CELLS PER ROLE =====
         The same strip, four different questions. Each role gets the figures he approved for its screen, computed
         from rows that actually exist; where the schema cannot answer a label, the cell carries a real figure about
         the same work instead of a zero — a zero says «nothing to do», which is a different and untrue statement. */
      strip: (function(){
        const dl = c.deliveries || [];
        const sentToday = dl.filter(d => d.status === 'sent' && dOnly(d.date) === c.today).length;
        const key = String(c.roleKey || '');
        if (key === 'mnl'){
          return [
            { k: 'review', v: dl.filter(d => d.status === 'review').length, l: 'مستنية المراجعة', cls: 'w' },
            { k: 'appr',   v: dl.filter(d => d.status === 'approved' && dOnly(d.date) === c.today).length, l: 'اعتمدت النهاردة', cls: 'g' },
            { k: 'back',   v: dl.filter(d => d.status === 'rejected').length, l: 'راجعة بتعديل', cls: 'w' },
            { k: 'sent',   v: sentToday, l: 'اتبعت للعميل', cls: 'k' }
          ];
        }
        if (key === 'sys'){
          return [
            { k: 'wip',    v: dl.filter(d => d.status === 'draft').length, l: 'شغل جاري', cls: 'k' },
            { k: 'ready',  v: dl.filter(d => d.status === 'ready' || d.status === 'approved').length, l: 'جاهز للتسليم', cls: 'g' },
            { k: 'back',   v: dl.filter(d => d.status === 'rejected').length, l: 'راجع بتعديل', cls: 'w' },
            { k: 'hand',   v: sentToday, l: 'اتسلّم لمنة', cls: 'k' }
          ];
        }
        if (key === 'wld' || key === 'sales'){
          const L = c.leads || [];
          const newToday = L.filter(x => dOnly(x.created_at || x.createdAt || x.ts) === c.today).length;
          const followToday = L.filter(x => dOnly(x.next_follow_up || x.nextFollowUp) === c.today).length;
          const noReply = L.filter(x => String(x.status || '') === 'no_reply' || String(x.status || '') === 'no_answer').length;
          const monthN = L.filter(x => String(x.created_at || x.createdAt || x.ts || '').slice(0, 7) === c.month).length;
          return [
            { k: 'new',    v: newToday, l: 'ليدز جديدة', cls: newToday ? 'w' : 'k' },
            { k: 'follow', v: followToday, l: 'متابعة النهاردة', cls: 'w' },
            { k: 'noreply',v: noReply, l: 'من غير رد', cls: noReply ? 'w' : 'k' },
            { k: 'month',  v: monthN, l: key === 'sales' ? 'هدفي' : 'ليدز الشهر', cls: 'k' }
          ];
        }
        if (key === 'finance'){
          const m = money(c);
          return [
            { k: 'contracts', v: m.withFee.length, l: 'عقود', cls: 'g' },
            { k: 'nofee',     v: m.noFee, l: 'من غير سعر', cls: m.noFee ? 'w' : 'k' },
            { k: 'total',     v: m.total, l: 'المتعاقد عليه', cls: 'k' },
            { k: 'accounts',  v: m.rows.length, l: 'حسابات', cls: 'k' }
          ];
        }
        return [
          { k: 'short',  v: p.short,        l: 'ناقص',        cls: p.short ? 'w' : 'k' },
          { k: 'wait',   v: w.count,        l: 'مستني منك',   cls: w.count ? 'w' : 'k' },
          { k: 'done',   v: sentToday,      l: 'تمام',        cls: 'g' },
          { k: 'today',  v: p.today,        l: 'الخطة',       cls: 'k' }
        ];
      })()
    };
  }

  root.V5 = {
    ctx, posts, ladder, deliveries, previewText, dayItems, delivFor, late, waiting, money, chats,
    departments, reportsOf, home, lateFigure, approvalLate, cairoWallMs, spanAr,
    STEPS, NODATA_FROM, DEPT_REPORTS, REPORT_STATE, POST_TYPES, TASK_ST, DELIV_ST, dayInCairo,
    PLATFORMS, PLATFORM, countFor, captionsOf, hasImage,
    util: { iso, day, monthKey, dOnly, fmtDay, dayName, fmtMonth, ago, mins, cardReady, cardStarted, cardMissing, DAYS }
  };
})(window);
