/* Majaal office: service worker.
   It does three things: shows a push as a phone notification, brings the app forward when the notification is
   tapped, and keeps the app shell on the phone so the office opens without the network.

   THE BUILD IS THE CACHE NAME. The page registers `sw.js?v=<build>`, so this worker knows which build it belongs
   to before it does anything. Every cache it owns carries that build in its name, and activate deletes every cache
   that does not — so a deploy can never be answered by the previous build's copy.

   WHAT IS NEVER CACHED: version.json (it is how a new build is discovered), anything that is not a GET, anything
   from another origin (Supabase, the auth endpoints), and anything under /auth/ or /rest/. A cached token or a
   cached POST answer would break signing in, which is worse than being offline.
   ============================================================ */
self.SW_VERSION = 'mj-20261226-1415-v2.0.92';   /* informational: the real key is the ?v= the page registers with */
const SW_BUILD = (function(){
  try { return new URL(self.location.href).searchParams.get('v') || ''; } catch(e){ return ''; }
})();
const SHELL_CACHE = 'mj-shell-' + (SW_BUILD || 'dev');
const CAST_CACHE = 'mj-cast-' + (SW_BUILD || 'dev');
const KEEP = [SHELL_CACHE, CAST_CACHE];
/* ===== كاش الملفات مش مربوط بالبناء =====
   الكاش كان مفتاحه رقم البناء، وكل بناء كان بيكلّف محمد الـ١.١٦ ميجا كلها تاني. الملفات اللي اسمها فيه
   بصمة المحتوى (`app-906789ee.js`) مش بتتغير غير لما المحتوى يتغير — فمفتاحها اسم الملف بس، وبتتخدم
   من الكاش للأبد. الملفات اللي اسمها ثابت (`leads-new.js`) بتتخدم من الكاش فورًا وبتتحدّث في الخلفية
   (stale-while-revalidate)، فالبناء اللي بيلمس ملف واحد بيكلّف حجم الملف ده مش الميجا.
   الكاش ده **مش بيتمسح** عند تفعيل بناء جديد. */
const ASSET_CACHE = 'mj-assets-v1';
const HASHED = /-[0-9a-f]{8}\.(js|css)$/i;
function assetKey(u){
  /* ===== BUILD-KEYED FOR FIXED-NAME FILES =====
     `leads-new.js` مش اسمه بصمة محتوى، فالكاش كان بيمسكه بالمسار بس ويخدّمه فورًا — يعني ملف قديم
     من بناء قديم يفضل يتخدّم بعد النشر، والتصليح ينزل على السيرفر ومحمد يفضل شايف القديم. الاسم الثابت
     بيتنادى بـ?v=<البناء> من index.html، فالبناء بقى جزء من مفتاح الكاش: بناء جديد = مفتاح جديد = نت.
     الملفات اللي اسمها بصمة محتوى تفضل بمفتاح المسار، فمفيش تحميل زيادة لما المحتوى ما اتغيرش. */
  var base = new URL(u.pathname, u.origin).href;
  return HASHED.test(u.pathname) ? base : base + (u.search || '');
}

self.addEventListener('install', function(e){
  /* ===== THE NEW WORKER TAKES OVER, IT DOES NOT WAIT FOR A TAP =====
     This used to wait for «فيه نسخة جديدة — اضغط للتحديث», and that banner is exactly why he was still running a
     build from hours earlier: every fix shipped tonight sat in a waiting worker while his phone kept the old
     shell, so the button still looked like a link and the videos still preloaded. A build that does not arrive is
     a build that was never shipped. The caches are keyed by build and purged on activate, so taking over cannot
     mix two builds together. */
  /* ===== البناء الجديد ما بياخدش التطبيق المفتوح =====
     كان `skipWaiting()` هنا بيخلّي أي بناء جديد يستلم التحكم على طول، والصفحة المفتوحة تسمع
     `controllerchange` وتعيد تحميل نفسها — ومع النشر المتكرر ده بيحصل تحت إيد محمد وهو شغال.
     دلوقتي الوركر الجديد **بيستنى**، والبناء بيتطبق في الفتحة الجاية. لو الصفحة طلبت التحديث
     بنفسها (رسالة mj-skip-waiting) بيستلم فورًا زي الأول. */
  /* ===== واخد التطبيق على طول، والصفحة هي اللي تعيد التحميل مرة واحدة =====
     الاستنى كان معناه إن البناء يوصل في الفتحة اللي بعد الجاية، ومحمد كان بيفتح ويشوف القديم.
     دلوقتي الوركر الجديد بياخد التحكم فورًا، والصفحة بتسمع `controllerchange` وتعمل reload واحد
     محروس بـsessionStorage، فمفيش لوب ومفيش فلاش. */
  try { self.skipWaiting(); } catch(x){}
  e.waitUntil((async function(){
    try { await precacheShell(); } catch(x){}
  })());
});
self.addEventListener('activate', function(e){
  e.waitUntil((async function(){
    try {
      const keys = await caches.keys();
      /* مفيش مسح لكاش الملفات: هو اللي بيخلي الفتحة التانية ببلاش */
      await Promise.all(keys.filter(function(k){ return k.indexOf('mj-') === 0 && k !== ASSET_CACHE && KEEP.indexOf(k) < 0; })
        .map(function(k){ return caches.delete(k); }));
      /* كاش الملفات بيفضل، بس نسخ البناء القديم منه بتتشال — المفاتيح بقت فيها رقم البناء. */
      try {
        const ac = await caches.open(ASSET_CACHE);
        const reqs = await ac.keys();
        await Promise.all(reqs.filter(function(r){ return r.url.indexOf('?v=') > 0 && SW_BUILD && r.url.indexOf(SW_BUILD) < 0; })
          .map(function(r){ return ac.delete(r); }));
      } catch(x){}
    } catch(x){}
    await self.clients.claim();
    try { const list = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
      list.forEach(function(c){ try { c.postMessage({ type: 'mj-activated', build: SW_BUILD }); } catch(x){} }); } catch(x){}
  })());
});
/* ===== THE SHELL LIST COMES FROM index.html ITSELF =====
   Hard-coding the file names here would break the day a bundle is renamed or split, and the failure would be
   silent (a missing file in a cache nobody looks at). So the worker reads the page it just fetched and takes every
   same-origin script and stylesheet it references, plus the manifest and the icons. */
async function precacheShell(){
  const report = { cache: SHELL_CACHE, build: SW_BUILD, added: 0, skipped: 0, failed: [], err: '' };
  try {
  const base = self.registration.scope;
  const cache = await caches.open(SHELL_CACHE);
  let html = '';
  try {
    const r = await fetch(new URL('index.html', base).href, { cache: 'no-store' });
    if (!r || !r.ok){ report.err = 'index.html ' + (r ? r.status : 'no response'); return report; }
    html = await r.text();
    await cache.put(new URL('index.html', base).href, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    report.added++;
  } catch(e){ report.err = 'index fetch: ' + (e && e.message); return report; }
  const urls = new Set();
  const add = function(u){ try { const abs = new URL(u, base).href; if (abs.indexOf(base) === 0) urls.add(abs); } catch(e){} };
  try {
    const reScript = /<script[^>]+src=["']([^"']+)["']/gi;
    const reLink = /<link[^>]+href=["']([^"']+)["']/gi;
    let m;
    while ((m = reScript.exec(html))) add(m[1]);
    while ((m = reLink.exec(html))){ if (/stylesheet|manifest|apple-touch-icon|icon/i.test(m[0])) add(m[1]); }
  } catch(e){}
  add('icon192.png'); add('icon512.png'); add('icon-maskable512.png');
  /* the logo is a file now, not 80 KB of base64 repeated three times inside index.html */
  add('logo-mark.png');
  /* the pictures that used to be base64 inside the app bundle: they are files now, and the worker cannot see
     them by reading index.html, so they are named here */
  add('media-17aef9fa5a.jpg');
  add('media-1938c72963.jpg');
  add('media-1de68f3bb3.jpg');
  add('media-268acc006e.jpg');
  add('media-2f8cc2fc25.jpg');
  add('media-319e97f85d.jpg');
  add('media-44f07fcc61.jpg');
  add('media-6d7c9e45ec.jpg');
  add('media-8a90a32715.png');
  add('media-8d4db9bdcc.jpg');
  add('media-9991d4927b.jpg');
  add('media-a9db9ae9f4.jpg');
  add('media-b91e856c3a.jpg');
  add('media-d25d2d9299.jpg');
  add('media-dae696f2f6.jpg');
  add('media-e73834dbca.jpg');
  add('media-f5a83c8c37.jpg');
  await Promise.all(Array.from(urls).map(async function(u){
    try { const hit = await cache.match(u); if (hit){ report.skipped++; return; } } catch(e){}
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (r && r.ok){
        await cache.put(u, r.clone());
        /* ونفس الملف في كاش الملفات الثابت بمفتاح الاسم — البناء الجاي يلاقيه بدل ما ينزّله تاني */
        try { const ac = await caches.open(ASSET_CACHE); await ac.put(assetKey(new URL(u)), r.clone()); } catch(x){}
        report.added++;
      } else { report.failed.push(u.replace(base, '') + ' ' + (r ? r.status : 'x')); }
    }
    catch(e){ report.failed.push(u.replace(base, '') + ' ERR ' + (e && e.message)); }
  }));
  report.total = urls.size;
  } catch(e){ report.err = 'outer: ' + (e && e.message); }
  return report;
}
self.addEventListener('message', function(e){
  const d = e.data || {};
  /* the only path that lets a waiting worker take over: he pressed the bar */
  if (d && d.type === 'mj-skip-waiting'){ try { self.skipWaiting(); } catch(x){} }
  if (d && d.type === 'mj-precache-now'){
    e.waitUntil((async function(){
      const r = await precacheShell();
      try { const list = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' }); list.forEach(function(c){ try { c.postMessage({ type: 'mj-precache-result', r: r }); } catch(x){} }); } catch(x){}
    })());
  }
  /* THE PAGE KNOWS EXACTLY WHAT IT LOADED, so it hands the list over as a belt: if the install-time precache
     missed anything (a slow first load, a worker that was already installed from an earlier visit), this fills it. */
  if (d && d.type === 'mj-precache' && Array.isArray(d.urls)){
    e.waitUntil((async function(){
      try {
        const c = await caches.open(SHELL_CACHE);
        await Promise.all(d.urls.slice(0, 60).map(async function(u){
          try {
            const abs = new URL(u, self.registration.scope).href;
            if (abs.indexOf(self.registration.scope) !== 0) return;
            if (/version\.json/.test(abs)) return;
            const hit = await c.match(abs);
            if (hit) return;
            const r = await fetch(abs, { cache: 'no-store' });
            if (r && r.ok) await c.put(abs, r.clone());
          } catch(x){}
        }));
      } catch(x){}
    })());
  }
});
self.addEventListener('push', function(e){
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { try { d = { body: e.data.text() }; } catch(y){ d = {}; } }
  /* a push with no readable payload still has to show SOMETHING: a silent worker looks exactly like a phone
     that never received anything, which is the worst possible failure for the person waiting on it */
  if (d.notification && !d.title && !d.body){ d = { title: d.notification.title, body: d.notification.body }; }
  var title = d.title || 'مجال أجنسي';
  var body = d.body || (d.message || '');
  e.waitUntil(self.registration.showNotification(title, {
    body: body, tag: d.tag || 'majaal', renotify: true, lang: 'ar', dir: 'rtl',
    icon: 'icon192.png', badge: 'icon192.png', vibrate: d.vibrate || [180, 90, 180],
    requireInteraction: true,
    data: { url: d.url || './', ref: d.ref || '', refKind: d.refKind || '' }
  }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var dd = e.notification.data || {};
  var url = dd.url || './';
  if (dd.ref) url += (url.indexOf('?') < 0 ? '?' : '&') + 'open=' + encodeURIComponent((dd.refKind || 'task') + ':' + dd.ref);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++){
      if ('focus' in list[i]){
        if (dd.ref) list[i].postMessage({ type: 'mj-open', ref: dd.ref, refKind: dd.refKind || 'task' });
        return list[i].focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});

/* ===== FETCH: WHAT MAY COME FROM THE PHONE, AND WHAT MAY NOT =====
   A navigation goes to the network first and is answered from the shell only when the network fails — that is the
   offline case he asked for, and it can never serve an old build while the signal is fine.
   A file whose URL carries ?v= is immutable (the build is in the URL), so it is answered from the cache first.
   Everything else stays network-fresh. */
const OFFLINE_HTML = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<body style="margin:0;background:#011633;color:#eaf1f9;font:16px system-ui;padding:40px 24px;text-align:center;direction:rtl">' +
  '<div style="font-size:20px;font-weight:700;margin-bottom:10px">مفيش نت ومفيش نسخة محفوظة</div>' +
  '<div style="color:#93a8c2;line-height:1.6">افتح التطبيق لما النت يرجع.</div></body>';
const NEVER = /\/(version\.json|auth\/|rest\/|realtime\/|storage\/v1\/|index\.html$|sw\.js$)/;
function isImmutable(u){ return !!u.searchParams.get('v') || /\/assets\//.test(u.pathname); }
self.addEventListener('fetch', function(e){
  const req = e.request;
  if (!req || req.method !== 'GET') return;                        /* a POST is never cached, ever */
  let u; try { u = new URL(req.url); } catch(x){ return; }
  if (u.origin !== self.location.origin) return;                   /* Supabase and fonts stay untouched */
  if (NEVER.test(u.pathname)) return;                              /* the build check and every token call */
  if (req.mode === 'navigate'){
    e.respondWith((async function(){
      try { return await fetch(req, { cache: 'no-store' }); }
      catch(x){
        try {
          const c = await caches.open(SHELL_CACHE);
          /* الـHTML عمره ما يترد من كاش بـignoreSearch: عنوان مختلف ≠ صفحة مختلفة عند الكاش، وده اللي كان
             بيرجّع index.html قديم بعد التحديث. المطابقة على العنوان بالظبط بس (النسخة الأوفلاين). */
          const hit = await c.match(new URL('index.html', self.registration.scope).href);
          if (hit) return hit;
        } catch(y){}
        return new Response(OFFLINE_HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }
  if (isImmutable(u)){
    e.respondWith((async function(){
      const c = await caches.open(SHELL_CACHE);
      const hit = await c.match(req, { ignoreSearch: false });
      if (hit) return hit;
      const res = await fetch(req);
      try { if (res && res.ok && res.type !== 'opaque') await c.put(req, res.clone()); } catch(x){}
      return res;
    })());
    return;
  }
  /* الـHTML مش بيتحفظ في الكاش هنا خالص: هو اللي بيقول أي بايندل يتحمّل، فنسخة قديمة منه = بيلد قديم للأبد. */
  if (/\.html?$/i.test(u.pathname)){
    e.respondWith(fetch(req, { cache: 'no-store' }).catch(function(){ return new Response('', { status: 504 }); }));
    return;
  }
  if (/\.(js|css)$/i.test(u.pathname)){
    const key = assetKey(u);
    const hashed = HASHED.test(u.pathname);
    e.respondWith((async function(){
      const c = await caches.open(ASSET_CACHE);
      const hit = await c.match(key);
      if (hashed){
        /* الاسم فيه بصمة المحتوى: الكاش هو المصدر، والشبكة بس لو مش موجود */
        if (hit) return hit;
        try {
          const res = await fetch(req);
          try { if (res && res.ok && res.type !== 'opaque') await c.put(key, res.clone()); } catch(x){}
          return res;
        } catch(x){ return new Response('', { status: 504 }); }
      }
      /* اسم ثابت: الكاش فورًا والتحديث في الخلفية */
      const net = fetch(req, { cache: 'no-store' }).then(async function(res){
        try { if (res && res.ok && res.type !== 'opaque') await c.put(key, res.clone()); } catch(x){}
        return res;
      }).catch(function(){ return null; });
      if (hit){ net.catch(function(){}); return hit; }
      const res = await net;
      return res || new Response('', { status: 504 });
    })());
  }
});
