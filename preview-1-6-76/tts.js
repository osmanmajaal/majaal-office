/* ============================================================================
   tts.js — صوت الرسائل في المكتب (بديل زرار 🔊)
   ----------------------------------------------------------------------------
   الصوت بيتولّد على السيرفر (Supabase Edge Function) ويرجع ملف جاهز،
   فالموبايل بيشغّله زي أي صوت في الصفحة. مفيش أي حاجة تتنزّل على الجهاز.

   التركيب (تعديلين بس):
   ١) في index.html، قبل سكربت التطبيق:   <script src="tts.js"></script>
   ٢) في هاندلر زرار 🔊:
        window.TTS.toggle(msg.id, msg.text, msg.sender_id)

   الفرونت مبيبعتش اسم الصوت خالص — بيبعت person_id بس، والفانكشن هي اللي
   تعرف صوت كل واحد من خريطتها. محدش يقدر يلعب في الأصوات من المتصفح.
   ========================================================================== */
(function () {
  "use strict";

  // ⬇️⬇️ مكان واحد بس للسيرفر. لو اسم الفانكشن اتغير، بيتغير هنا وبس.
  var TTS_URL = "https://eyrwntegoxuvxutvgujh.supabase.co/functions/v1/swift-handler";
  var ANON_KEY = "sb_publishable_LLW_sL8s_Ug4h_H6hSnZlQ_dH7nQhBS"; // نفس المفتاح العام اللي التطبيق بيستخدمه
  // ⬆️⬆️

  var MAX_CHARS = 550;     // حد الفانكشن
  var CACHE_LIMIT = 60;    // آخر ٦٠ رسالة في الميموري

  var cache = new Map();    // msgId -> objectURL
  var inflight = new Map(); // msgId -> Promise<objectURL>

  var currentEl = null;
  var currentKey = null;
  var queueToken = 0;

  // توكن جلسة المستخدم — مش الـanon key. الفانكشن بتفرّق بينهم وترفض التاني.
  async function getToken() {
    try {
      if (typeof window.__ttsToken === "function") {
        var t = await window.__ttsToken();
        if (t) return { token: t, isUser: true };
      }
    } catch (e) { /* كمّل */ }
    var client = window.supabaseClient || window.supabase || window.sb || window._supabase;
    try {
      if (client && client.auth && client.auth.getSession) {
        var r = await client.auth.getSession();
        var s = r && r.data && r.data.session;
        if (s && s.access_token) return { token: s.access_token, isUser: true };
      }
    } catch (e) { /* كمّل */ }
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && k.indexOf("-auth-token") > 0) {
          var v = JSON.parse(localStorage.getItem(k));
          var tok = v && (v.access_token || (v.currentSession && v.currentSession.access_token));
          if (tok) return { token: tok, isUser: true };
        }
      }
    } catch (e) { /* كمّل */ }
    console.warn("[tts] مفيش جلسة مستخدم — الطلب هيترفض. حدّد window.__ttsToken لو التطبيق بيحفظ التوكن في مكان تاني.");
    return { token: ANON_KEY, isUser: false };
  }

  // تقسيم الرسائل الطويلة لجمل قصيرة
  function chunk(text) {
    var t = String(text || "").replace(/\s+/g, " ").trim();
    if (!t) return [];
    if (t.length <= MAX_CHARS) return [t];
    var out = [], rest = t;
    while (rest.length > MAX_CHARS) {
      var cut = rest.lastIndexOf(". ", MAX_CHARS);
      if (cut < 200) cut = rest.lastIndexOf("، ", MAX_CHARS);
      if (cut < 200) cut = rest.lastIndexOf(" ", MAX_CHARS);
      if (cut < 100) cut = MAX_CHARS;
      out.push(rest.slice(0, cut + 1).trim());
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) out.push(rest);
    return out;
  }

  function keyFor(msgId, text, part) {
    return msgId ? "m:" + msgId + (part ? "#" + part : "") : "t:" + text.slice(0, 60) + ":" + text.length;
  }

  function remember(key, url) {
    cache.set(key, url);
    if (cache.size > CACHE_LIMIT) {
      var oldest = cache.keys().next().value;
      try { URL.revokeObjectURL(cache.get(oldest)); } catch (e) {}
      cache.delete(oldest);
    }
  }

  async function fetchAudio(key, text, personId) {
    if (cache.has(key)) return cache.get(key);
    if (inflight.has(key)) return inflight.get(key);

    var p = (async function () {
      var auth = await getToken();
      var res = await fetch(TTS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + auth.token,
          "apikey": ANON_KEY
        },
        body: JSON.stringify({ text: text, person_id: personId || "" })
      });
      if (!res.ok) {
        var detail = "";
        try { detail = (await res.text()).slice(0, 600); } catch (e) {}
        var err = new Error("tts " + res.status);
        err.status = res.status;
        err.detail = detail;
        err.isUser = auth.isUser;
        throw err;
      }
      var blob = await res.blob();
      if (blob.size < 2000) throw new Error("ملف صوت فاضي (" + blob.size + " بايت)");
      var url = URL.createObjectURL(blob);
      remember(key, url);
      return url;
    })();

    inflight.set(key, p);
    try { return await p; } finally { inflight.delete(key); }
  }

  // ---------------------------------------------------------------------------
  // الحالة على الزرار + «بيجهّز الصوت…»
  // ---------------------------------------------------------------------------
  var STYLE_ID = "tts-style";
  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent =
      '[data-tts-state="loading"]{opacity:.55}' +
      '[data-tts-state="loading"]::after{content:"…";font-weight:700}' +
      '[data-tts-state="playing"]{animation:tts-pulse 1.1s ease-in-out infinite;' +
      'box-shadow:0 0 0 2px rgba(212,175,55,.75) inset}' +
      '@keyframes tts-pulse{0%,100%{opacity:1}50%{opacity:.55}}' +
      '#tts-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;' +
      'max-width:86vw;background:#1b1b1b;color:#fff;padding:10px 16px;border-radius:16px;' +
      'font-size:14px;line-height:20px;text-align:center;' +
      'z-index:99999;box-shadow:0 6px 20px rgba(0,0,0,.28);opacity:0;transition:opacity .18s;' +
      'pointer-events:none;direction:rtl;font-family:inherit}' +
      '#tts-toast.show{opacity:.96}';
    document.head.appendChild(st);
  }

  var toastTimer = null;
  function toast(text, ms) {
    ensureStyle();
    var el = document.getElementById("tts-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "tts-toast";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(function () { el.classList.remove("show"); }, ms);
  }
  function hideToast() {
    var el = document.getElementById("tts-toast");
    if (el) el.classList.remove("show");
    clearTimeout(toastTimer);
  }

  function setState(msgId, state) {
    if (!msgId) return;
    var nodes = document.querySelectorAll('[data-tts-id="' + msgId + '"]');
    for (var i = 0; i < nodes.length; i++) {
      if (state === "idle") nodes[i].removeAttribute("data-tts-state");
      else nodes[i].setAttribute("data-tts-state", state);
    }
  }

  function stop() {
    queueToken++;
    if (currentEl) { try { currentEl.pause(); } catch (e) {} }
    if (currentKey) setState(currentKey, "idle");
    currentEl = null; currentKey = null;
    if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    hideToast();
  }

  // صوت الجهاز: الفولباك الوحيد.
  function deviceVoice(text) {
    if (!("speechSynthesis" in window)) return;
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "ar-EG";
    window.speechSynthesis.speak(u);
  }

  // رسالة خطأ مقروءة على الموبايل، وفيها كلام السيرفر نفسه مش كلام عام.
  function reasonFrom(err) {
    if (err && err.status === 401) {
      if (err.isUser === false) return "الصوت مش راضي: مفيش جلسة مستخدم";
      return "الصوت مش راضي: الجلسة مرفوضة";
    }
    var detail = (err && err.detail) || "";
    try {
      var j = JSON.parse(detail);
      if (j && j.error) {
        var msg = String(j.error);
        if (j.tried && j.tried.length) msg += " — " + String(j.tried[0]);
        return clip(msg);
      }
    } catch (e) { /* مش JSON */ }
    if (detail) return clip(detail.replace(/\s+/g, " "));
    if (err && err.status) return "الصوت مش راضي (كود " + err.status + ")";
    return "الصوت مش راضي يجيب دلوقتي";
  }

  function clip(s) {
    s = String(s).trim();
    return s.length > 120 ? s.slice(0, 120) + "…" : s;
  }

  function playUrl(url) {
    return new Promise(function (resolve) {
      var el = new Audio(url);
      el.preload = "auto";
      currentEl = el;
      el.addEventListener("playing", function () { if (currentKey) setState(currentKey, "playing"); });
      el.addEventListener("ended", function () { resolve(true); });
      el.addEventListener("error", function () { resolve(false); });
      el.play().then(function () { resolve("playing"); }).catch(function () { resolve(false); });
    });
  }

  async function play(msgId, text, personId) {
    var myToken = ++queueToken;
    stop();
    /* ===== صوت واحد في الوقت الواحد =====
       The message reader and the voice-note player are two separate players. Starting the reader while a recording
       was playing left both running, which sounds like a broken file, not like two clips. The reader stops the
       recording first, and the recording stops the reader. */
    try { if (window.__vpStop) window.__vpStop(true); } catch (e) {}
    queueToken = myToken;

    var parts = chunk(text);
    if (!parts.length) return;

    currentKey = msgId || null;
    setState(msgId, "loading");
    toast("بيجهّز الصوت…");

    var pending = fetchAudio(keyFor(msgId, parts[0], 0), parts[0], personId);
    var prefetch = parts.length > 1
      ? fetchAudio(keyFor(msgId, parts[1], 1), parts[1], personId).catch(function () { return null; })
      : null;

    var url;
    try {
      url = await pending;
    } catch (err) {
      console.warn("[tts] فشل:", err && err.status, err && err.detail);
      setState(msgId, "idle");
      hideToast();
      toast(reasonFrom(err), 6000);
      deviceVoice(parts.join(" "));
      return;
    }
    if (queueToken !== myToken) return;

    hideToast();
    await playUrl(url);

    for (var i = 1; i < parts.length; i++) {
      if (queueToken !== myToken) return;
      var u;
      try {
        if (i === 1 && prefetch) {
          u = await prefetch.then(function (x) { return x || fetchAudio(keyFor(msgId, parts[1], 1), parts[1], personId); });
        } else {
          u = await fetchAudio(keyFor(msgId, parts[i], i), parts[i], personId);
        }
      } catch (e) { break; }
      if (queueToken !== myToken) return;
      await playUrl(u);
    }

    setState(msgId, "idle");
    if (queueToken === myToken) currentEl = null;
  }

  function toggle(msgId, text, personId) {
    if (currentEl && !currentEl.paused) { stop(); return; }
    return play(msgId, text, personId);
  }

  window.TTS = {
    play: play,
    toggle: toggle,
    stop: stop,
    config: function (opts) {
      if (opts && opts.url) TTS_URL = opts.url;
      if (opts && opts.anonKey) ANON_KEY = opts.anonKey;
    },
    url: function () { return TTS_URL; }
  };
})();
