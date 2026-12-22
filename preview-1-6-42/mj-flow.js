/* ==========================================================================
   MJ_FLOW — مسار العميل وبوابة الحسابات
   --------------------------------------------------------------------------
   ملف مستقل. مش بيلمس باندل المكتب، وبيتعلق على كارت العميل من غير تعديل على
   كود التطبيق: بيراقب الشاشة اللي اسمها «كارت العميل» وبيحط قسم المسار تحتها.
   القراءة والكتابة كلها عبر الداتابيز — والبوابة نفسها في الداتابيز، فأي محاولة
   دخول للتشغيل من غير أبروف حسابات بترفض من السيرفر برسالة واضحة.

   التوصيل: سطر واحد في index.html قبل app-409b1df8.js:
     <script defer src="mj-flow.js?v=BUILD"></script>
   ========================================================================== */
(function () {
  'use strict';

  var URL = 'https://eyrwntegoxuvxutvgujh.supabase.co';
  var KEY = 'sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS';

  var S = { id: null, state: null, events: [], clients: null, busy: false, form: '', msg: '', ok: '', inv: null };
  var SLOT = 'mj-flow-slot';

  var CSS = ''
    + '.mjf-wrap{margin:10px 0 4px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:11px 11px 9px}'
    + '.mjf-hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}'
    + '.mjf-hd b{font-size:13px;color:#eef4fc}'
    + '.mjf-hd i{font-size:11px;color:#e6b64c;font-style:normal;font-weight:700}'
    + '.mjf-dots{display:flex;gap:4px;direction:rtl;margin-bottom:8px}'
    + '.mjf-dot{flex:1;height:22px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;'
    + 'background:rgba(255,255,255,.06);color:#7f93ad;border:1px solid rgba(255,255,255,.07)}'
    + '.mjf-dot.done{background:rgba(230,182,76,.20);color:#f0c96e;border-color:rgba(230,182,76,.45)}'
    + '.mjf-dot.cur{background:#e6b64c;color:#0b1f3a;border-color:#e6b64c}'
    + '.mjf-dot.gate{border-color:rgba(226,86,74,.65)}'
    + '.mjf-now{font-size:11.5px;color:#b9c9dd;margin:2px 0 6px;line-height:1.7}'
    + '.mjf-now b{color:#eef4fc}'
    + '.mjf-gate{font-size:11px;padding:6px 8px;border-radius:9px;margin:6px 0;line-height:1.6}'
    + '.mjf-gate.ok{background:rgba(47,191,113,.12);color:#7fdca6;border:1px solid rgba(47,191,113,.3)}'
    + '.mjf-gate.bad{background:rgba(226,86,74,.12);color:#f0a29b;border:1px solid rgba(226,86,74,.35)}'
    + '.mjf-miss{font-size:11px;color:#9fb2c9;margin:6px 0;display:flex;flex-wrap:wrap;gap:5px;align-items:center}'
    + '.mjf-chip{font-size:10.5px;padding:2px 7px;border-radius:20px;background:rgba(255,255,255,.07);color:#c9d6e6}'
    + '.mjf-chip.miss{background:rgba(240,162,58,.14);color:#f3c07a;border:1px solid rgba(240,162,58,.3)}'
    + '.mjf-btn{width:100%;margin-top:8px;min-height:40px;border-radius:11px;border:0;background:#e6b64c;color:#0b1f3a;font-weight:800;font-size:12.5px;font-family:inherit}'
    + '.mjf-btn.ghost{background:rgba(255,255,255,.06);color:#dbe6f3;border:1px solid rgba(255,255,255,.14)}'
    + '.mjf-btn.locked{background:rgba(226,86,74,.16);color:#f0a29b;border:1px solid rgba(226,86,74,.4)}'
    + '.mjf-btn[disabled]{opacity:.45}'
    + '.mjf-row{display:flex;gap:6px}'
    + '.mjf-form{margin-top:8px}'
    + '.mjf-form label{display:block;font-size:10.5px;color:#93a8c2;margin:6px 0 3px}'
    + '.mjf-form input{width:100%;box-sizing:border-box;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.13);'
    + 'border-radius:9px;color:#fff;font-size:12px;padding:9px;font-family:inherit}'
    + '.mjf-hint{font-size:10px;color:#8fa4bf;margin-top:5px;line-height:1.6}'
    + '.mjf-msg{font-size:11px;margin-top:7px;padding:7px 8px;border-radius:9px;line-height:1.6}'
    + '.mjf-msg.bad{background:rgba(226,86,74,.13);color:#f3aaa4;border:1px solid rgba(226,86,74,.35)}'
    + '.mjf-msg.ok{background:rgba(47,191,113,.12);color:#87dcaa;border:1px solid rgba(47,191,113,.28)}'
    + '.mjf-evs{margin-top:9px;border-top:1px solid rgba(255,255,255,.07);padding-top:6px}'
    + '.mjf-ev{display:flex;gap:7px;font-size:10.5px;color:#9fb2c9;padding:2px 0;line-height:1.5}'
    + '.mjf-ev i{color:#6f84a0;font-style:normal;min-width:32px}'
    + '.mjf-empty{font-size:11px;color:#8fa4bf;padding:6px 0}'
    + '.mjf-done{font-size:11.5px;color:#87dcaa;margin-top:6px}'
    + '.mjf-lst{position:absolute;top:6px;left:8px;font-size:9.5px;font-weight:700;color:#e6b64c;background:rgba(230,182,76,.14);border:1px solid rgba(230,182,76,.35);border-radius:20px;padding:1px 6px}'
    + '.mjf-lst.warn{color:#f0a29b;background:rgba(226,86,74,.14);border-color:rgba(226,86,74,.4)}'
    + '.ac-card{position:relative}';

  function style() {
    if (document.getElementById('mjf-css')) return;
    var st = document.createElement('style');
    st.id = 'mjf-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  function db() {
    try { if (typeof SB !== 'undefined' && SB && SB.from) return SB; } catch (e) {}
    if (!window.__mjFlowClient) {
      if (typeof supabase === 'undefined' || !supabase.createClient) throw new Error('supabase مش محمّل');
      window.__mjFlowClient = supabase.createClient(URL, KEY);
    }
    return window.__mjFlowClient;
  }
  function esc(v) {
    if (typeof window.esc === 'function') { try { return window.esc(v); } catch (e) {} }
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function egp(n) { var v = Number(n); return (isFinite(v) && v) ? v.toLocaleString('en-US') + ' ج.م' : ''; }
  function when(v) {
    var t = Date.parse(v || ''); if (isNaN(t)) return '';
    var d = new Date(t);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }

  var lastClickId = null;
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-act="openacc"]') : null;
    if (t && t.dataset && t.dataset.id) lastClickId = t.dataset.id;
  }, true);

  function screen() {
    var t = document.getElementById('dr-title');
    var title = t ? t.textContent.trim() : '';
    /* ===== THE SCREEN IS THE FORM, NOT THE HEADING =====
       The client card is titled with the CLIENT'S NAME now, so matching on «كارت العميل»/«عميل جديد» would have
       stopped the flow bar from drawing the moment that changed. The form itself is the tell: #in-name exists only
       on the intake card. The titles stay as a fallback for the older heading. */
    if (document.getElementById('in-name')) return 'card';
    if (title === 'كارت العميل') return 'card';
    if (title === 'عميل جديد') return 'card';
    if (title === 'العملاء') return 'list';
    return null;
  }
  function clientId() {
    var body = document.getElementById('dr-body'); if (!body) return null;
    var title = (document.getElementById('dr-title') || {}).textContent || '';
    var nm = '';
    if (title.trim() === 'كارت العميل') {
      var b = body.querySelector('.card .hd b'); nm = b ? b.textContent.trim() : '';
    } else {
      var inp = document.getElementById('in-name');
      nm = inp ? String(inp.value || '').trim() : '';
      if (!nm) { var sb = body.querySelector('.sec b'); nm = sb ? sb.textContent.trim() : ''; }
    }
    if (S.clients && nm) {
      var hit = S.clients.filter(function (c) { return String(c.name || '').trim() === nm; })[0];
      if (hit) return hit.id;
    }
    return nm ? null : lastClickId;
  }
  function loadClients() {
    if (S.clients) return Promise.resolve(S.clients);
    /* ===== NO SESSION, NO READ =====
       This page is drawn inside the drawer, and the drawer is built once at boot — before the session is attached.
       The read went out on the anonymous key, came back empty, and the picker then offered «no clients» for the
       whole session. A read that has no session behind it is not an answer, so it is not made. */
    return db().auth.getSession().then(function (s) {
      if (!(s && s.data && s.data.session)) return [];
      return db().from('clients').select('id,name').then(function (r) {
        if (r && r.data) S.clients = r.data;
        return S.clients || [];
      }, function () { return []; });
    }, function () { return []; });
  }

  function actLabel(n) {
    return ({ 1: 'سجّل عرض سعر', 2: 'العميل وافق على العرض', 3: 'سجّل الدفع', 4: 'أبروف الحسابات',
      5: 'اعمل العقد والفاتورة', 6: 'افتح أكونت التشغيل', 7: 'اعتمد الخطة', 8: 'ابدأ التنفيذ',
      9: 'سجّل التسليم', 10: 'سجّل النتائج' })[n] || 'المرحلة اللي بعدها';
  }

  function render() {
    var st = S.state;
    if (!st) return '<div class="mjf-wrap"><div class="mjf-hd"><b>مسار العميل</b></div><div class="mjf-empty">بجيب المسار…</div></div>';
    var dots = st.steps.map(function (s) {
      var cls = s.done ? 'done' : (s.i === st.stage_i + 1 ? 'cur' : '');
      if (s.i === 6 && !st.gate.ok) cls += ' gate';
      return '<span class="mjf-dot ' + cls + '">' + s.i + '</span>';
    }).join('');
    var gate = st.gate.ok
      ? '<div class="mjf-gate ok">✓ أبروف الحسابات: ' + esc(st.gate.approved_by_name || 'اتسجل') + (st.gate.approved_at ? ' · ' + when(st.gate.approved_at) : '') + '</div>'
      : '<div class="mjf-gate bad">✕ البوابة مقفولة — ' + esc(st.gate.blocked_reason || 'مفيش أبروف من الحسابات') + '</div>';
    var miss = (st.missing || []).length
      ? '<div class="mjf-miss"><span>الناقص:</span>' + st.missing.map(function (m) { return '<span class="mjf-chip miss">' + esc(m) + '</span>'; }).join('') + '</div>' : '';
    var n = st.next_i, act = '';
    if (n) {
      var dis = ((n === 3 || n === 4) && !st.can_approve) ? ' disabled' : '';
      act = '<button class="mjf-btn" data-mjf="act"' + dis + '>' + esc(actLabel(n)) + '</button>';
      if ((n === 3 || n === 4) && !st.can_approve) act += '<div class="mjf-hint">الدفع والأبروف من الحسابات بس (صلاحية money).</div>';
      if (n === 6 && !st.gate.ok) act = '<button class="mjf-btn locked" data-mjf="gate-try">افتح أكونت التشغيل</button><div class="mjf-hint">هيترفض — البوابة محتاجة أبروف الحسابات.</div>';
    } else act = '<div class="mjf-done">✓ المسار خلص — العميل وصل النتائج.</div>';
    var ev = (S.events || []).slice(0, 4).map(function (e) {
      return '<div class="mjf-ev"><i>' + esc(when(e.at)) + '</i><span>' + esc(e.to_stage || '') + (e.note ? ' — ' + esc(e.note) : '') + '</span></div>';
    }).join('');
    return '<div class="mjf-wrap">'
      + '<div class="mjf-hd"><b>مسار العميل</b><i>' + st.stage_i + '/10</i></div>'
      + '<div class="mjf-dots">' + dots + '</div>'
      + '<div class="mjf-now">واقف عند: <b>' + esc(st.stage_label) + '</b>' + (st.next_label ? ' · اللي بعدها: <b>' + esc(st.next_label) + '</b>' : '') + '</div>'
      + gate + miss
      + (S.msg ? '<div class="mjf-msg bad">' + esc(S.msg) + '</div>' : '')
      + (S.ok ? '<div class="mjf-msg ok">' + esc(S.ok) + '</div>' : '')
      + (S.form ? formHTML(S.form) : act)
      + (ev ? '<div class="mjf-evs">' + ev + '</div>' : '')
      + '</div>';
  }

  function formHTML(kind) {
    var n = S.state ? S.state.next_i : null;
    if (kind === 'quote') {
      return '<div class="mjf-form"><label>مبلغ عرض السعر (ج.م)</label>'
        + '<input id="mjf-amount" type="number" inputmode="numeric" placeholder="من محرك التسعير">'
        + '<label>مرجع العرض (اختياري)</label><input id="mjf-ref" placeholder="رقم أو لينك">'
        + '<div class="mjf-row"><button class="mjf-btn" data-mjf="do-quote">حفظ عرض السعر</button>'
        + '<button class="mjf-btn ghost" data-mjf="cancel">إلغاء</button></div></div>';
    }
    if (kind === 'pay') {
      return '<div class="mjf-form"><label>المبلغ اللي اتحصّل (ج.م)</label>'
        + '<input id="mjf-amount" type="number" inputmode="numeric" placeholder="' + esc(S.state.quote && S.state.quote.amount || '') + '">'
        + '<label>مرجع الدفع</label><input id="mjf-ref" placeholder="تحويل / إنستاباي / كاش">'
        + '<div class="mjf-row"><button class="mjf-btn" data-mjf="do-pay">تسجيل الدفع</button>'
        + '<button class="mjf-btn ghost" data-mjf="cancel">إلغاء</button></div></div>';
    }
    if (kind === 'approve') {
      return '<div class="mjf-form"><label>ملاحظة الأبروف (اختياري)</label>'
        + '<input id="mjf-note" placeholder="اتأكدت من التحصيل">'
        + '<div class="mjf-row"><button class="mjf-btn" data-mjf="do-approve">أبروف الحسابات</button>'
        + '<button class="mjf-btn ghost" data-mjf="cancel">إلغاء</button></div></div>';
    }
    if (kind === 'invoice') {
      var p = S.inv || {};
      return '<div class="mjf-form"><label>الفاتورة من العقد: ' + esc(egp(p.amount)) + ' — ' + esc(p.title || '') + '</label>'
        + '<div class="mjf-row"><button class="mjf-btn" data-mjf="do-invoice">أصدر الفاتورة</button>'
        + '<button class="mjf-btn ghost" data-mjf="cancel">إلغاء</button></div></div>';
    }
    return '';
  }

  function wire(root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mjf]'); if (!b) return;
      var a = b.getAttribute('data-mjf');
      e.preventDefault(); e.stopPropagation();
      if (a === 'cancel') { S.form = ''; S.msg = ''; S.ok = ''; repaint(); return; }
      if (a === 'act') {
        var n = S.state.next_i;
        if (n === 1) { S.form = 'quote'; repaint(); return; }
        if (n === 3) { S.form = 'pay'; repaint(); return; }
        if (n === 4) { S.form = 'approve'; repaint(); return; }
        if (n === 5) { previewInvoice(); return; }
        advance({}); return;
      }
      if (a === 'gate-try') { advance({}); return; }
      if (a === 'do-quote' || a === 'do-pay') { advance({ amount: val('mjf-amount'), ref: val('mjf-ref') }); return; }
      if (a === 'do-approve') { advance({ note: val('mjf-note') }); return; }
      if (a === 'do-invoice') { commitInvoice(); return; }
    });
  }
  function val(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
  function repaint() { var w = document.getElementById(SLOT); if (!w) { paint(); return; } w.innerHTML = render(); wire(w); }

  function refresh() {
    if (!S.id) return;
    var id = S.id;
    return Promise.all([
      db().rpc('mj_flow_state', { p_client: id }),
      db().from('client_flow_events').select('*').eq('client_id', id).order('at', { ascending: false }).limit(6)
    ]).then(function (res) {
      if (id !== S.id) return;
      var st = res[0];
      if (st && st.error) S.msg = st.error.message || 'مش قادر أقرا المسار';
      else if (st && st.data) S.state = st.data;
      if (res[1] && res[1].data) S.events = res[1].data;
      repaint();
    }, function (e) { S.msg = (e && e.message) || 'مش قادر أقرا المسار'; repaint(); });
  }

  function advance(meta) {
    if (S.busy || !S.state) return;
    var n = S.state.next_i; if (!n) return;
    var body = { p_client: S.id };
    if (n === 1 || n === 3) body.p_meta = { amount: Number(meta.amount || 0), ref: meta.ref || null };
    if (n === 4) body.p_note = meta.note || null;
    S.busy = true; S.msg = ''; S.ok = '';
    db().rpc('mj_flow_advance', body).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = r.error.message || 'مرفوض'; S.form = ''; repaint(); return; }
      S.state = r.data; S.form = ''; S.ok = 'اتسجل ✓'; refresh();
    }, function (e) { S.busy = false; S.msg = (e && e.message) || 'مرفوض'; S.form = ''; repaint(); });
  }

  function previewInvoice() {
    if (S.busy) return;
    S.busy = true; S.msg = '';
    db().rpc('mj_flow_invoice', { p_client: S.id, p_commit: false }).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = r.error.message || 'مرفوض'; repaint(); return; }
      S.inv = r.data || {}; S.form = 'invoice'; repaint();
    }, function (e) { S.busy = false; S.msg = (e && e.message) || 'مرفوض'; repaint(); });
  }
  function commitInvoice() {
    if (S.busy) return;
    S.busy = true; S.msg = '';
    db().rpc('mj_flow_invoice', { p_client: S.id, p_commit: true }).then(function (r) {
      S.busy = false;
      if (r && r.error) { S.msg = r.error.message || 'مرفوض'; repaint(); return; }
      S.form = ''; S.ok = 'الفاتورة اتولدت من العقد ✓'; refresh();
    }, function (e) { S.busy = false; S.msg = (e && e.message) || 'مرفوض'; repaint(); });
  }

  function paint() {
    var body = document.getElementById('dr-body'); if (!body) return;
    var old = document.getElementById(SLOT);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var sc = screen();
    if (!sc) return;
    style();
    if (sc === 'list') { decorateList(body); return; }
    var id = clientId(); if (!id) return;
    if (id !== S.id) { S.id = id; S.state = null; S.events = []; S.form = ''; S.msg = ''; S.ok = ''; S.inv = null; }
    var wrap = document.createElement('div');
    wrap.id = SLOT; wrap.innerHTML = render();
    body.insertBefore(wrap, body.firstChild);
    wire(wrap);
    if (!S.state) refresh();
  }

  /* شريحة المرحلة على كل كارت عميل في القايمة */
  function decorateList(body) {
    var cards = body.querySelectorAll('.ac-card[data-id]');
    if (!cards.length) return;
    db().from('client_flow').select('client_id,stage_i,approved_at').then(function (r) {
      if (!r || !r.data) return;
      var by = {}; r.data.forEach(function (f) { by[f.client_id] = f; });
      Array.prototype.forEach.call(body.querySelectorAll('.ac-card[data-id]'), function (el) {
        var f = by[el.getAttribute('data-id')]; if (!f) return;
        var old = el.querySelector('.mjf-lst'); if (old) old.remove();
        var tag = document.createElement('span');
        tag.className = 'mjf-lst' + (f.stage_i >= 6 && !f.approved_at ? ' warn' : '');
        tag.textContent = f.stage_i + '/10';
        tag.title = 'مرحلة المسار';
        el.appendChild(tag);
      });
    }, function () {});
  }

  function watch() {
    style();
    var body = document.getElementById('dr-body');
    if (!body) { setTimeout(watch, 600); return; }
    new MutationObserver(function () { setTimeout(paint, 0); }).observe(body, { childList: true });
    loadClients().then(function () { paint(); });
  }

  window.MJ_FLOW = { refresh: refresh, paint: paint, _state: function () { return S; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();
