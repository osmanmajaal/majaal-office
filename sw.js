/* Majaal office: service worker. It does two things: shows a push as a phone notification, and
   brings the app forward when the notification is tapped. It caches nothing. */
/* SW_VERSION: bump this line whenever this file changes. The page registers sw.js?v=SW_VERSION, so a new
   version string makes the browser fetch and activate a new worker instead of running a cached one. */
self.SW_VERSION = 'mj-20261217-2100-v6cast198';   /* the page registers sw.js?v=BUILD, so this is informational now */
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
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

/* ============================================================
   THE CAST ASSETS ARE CACHED, AND THE BUILD IS THE KEY.

   Nineteen bodies and eighteen face maps are 4.02 MB, and until now they came down again on every visit:
   the worker cached nothing, and GitHub Pages' own cache expires in minutes. On a phone on mobile data
   that is the whole difference between an app and a page that is always loading.

   WHY THIS CANNOT SERVE A STALE BODY. The file names never change between builds — one body was replaced
   twice today under the same name — so caching by URL alone would be wrong. The page puts ?v=<build> on
   every cast asset URL, so a new build is a different URL: a miss, one fetch, then cached again. The
   cache is also wiped the moment a request arrives carrying a different version, so an old build's
   bodies cannot linger and cannot be served by a worker that is one build behind.

   WHAT IS NOT CACHED: index.html, the app's own scripts, version.json. Those must always come from the
   network or a new build could be missed, which is the failure this app has already had once.
   ============================================================ */
/* ============================================================
   THE SHELL: OPEN WHEN THE SIGNAL IS BAD, NEVER STALE WHEN IT IS GOOD.
   Network first, always: a request goes to the network, and only a FAILED request is answered from the
   cache. That is the whole anti-stale guarantee — while the phone has any connection it gets the build the
   server has, and a deploy cannot be served from a cache because the cache is never consulted first.
   The cached copy exists for the case that made him ask for this: a weak connection where the app would
   otherwise show nothing at all. One cache name, emptied on activate, so it cannot grow into a second
   source of truth.
   ============================================================ */
const SHELL_CACHE = 'mj-shell-v1';
const SHELL_RE = /\.(html|js|css|json)$/i;
/* THE BUILD THE WORKER LAST SAW, AND THE PAGES IT HAS ALREADY WARNED.
   He opened the app and got the build before last, after a deploy had gone live, and the only thing that
   fixed it was closing and reopening — which is not a fix, it is a chore handed to him. So the worker asks
   version.json on every activation with the cache switched off, and when the answer is not the build it
   knew, every open page is told to reload once. */
const BUILD_KEY = new URL('__build', self.registration.scope).href;
async function knownBuild(){ try { const c = await caches.open(SHELL_CACHE); const m = await c.match(BUILD_KEY); return m ? await m.text() : ''; } catch(e){ return ''; } }
async function setKnownBuild(b){ try { const c = await caches.open(SHELL_CACHE); await c.put(BUILD_KEY, new Response(b)); } catch(e){} }
async function checkBuildAndTell(){
  let b = '';
  try {
    const r = await fetch(new URL('version.json?t=' + Date.now(), self.registration.scope).href, { cache: 'no-store' });
    if (r && r.ok){ const j = await r.json(); b = String((j && j.build) || ''); }
  } catch(e){ return; }
  if (!b) return;
  const was = await knownBuild();
  await setKnownBuild(b);
  if (!was || was === b) return;                  /* first look, or the same build: nothing to say */
  try {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    list.forEach(function(c){ try { c.postMessage({ type: 'mj-build', build: b }); } catch(e){} });
  } catch(e){}
}
self.addEventListener('activate', function(e){
  e.waitUntil((async function(){
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(function(k){ return k.indexOf('mj-shell') === 0 && k !== SHELL_CACHE; })
        .map(function(k){ return caches.delete(k); }));
    } catch(x){}
    await self.clients.claim();
    await checkBuildAndTell();
  })());
});
self.addEventListener('message', function(e){
  const d = e.data || {};
  if (d && d.type === 'mj-check-build') e.waitUntil ? e.waitUntil(checkBuildAndTell()) : checkBuildAndTell();
});
const CAST_CACHE = 'mj-cast';
const CAST_ASSET = /\/assets\/(bodies|faces)\//;
const CAST_CLIP = /\/assets\/(walk|idle|sit_m|sit_f)\.glb$/;
function isCastAsset(u){ return CAST_ASSET.test(u.pathname) || CAST_CLIP.test(u.pathname); }
self.addEventListener('fetch', function(e){
  const req = e.request;
  if (!req || req.method !== 'GET') return;
  let u; try { u = new URL(req.url); } catch(x){ return; }
  if (u.origin !== self.location.origin) return;
  if (!isCastAsset(u)){
    /* A NAVIGATION IS NEVER ANSWERED FROM A CACHE. The shell cache kept a copy of index.html and served it
       whenever one navigation failed on a weak signal — which put a page from an older build on his phone while
       version.json said the new one. An old page is not a degraded app, it is a wrong app: that is how a build
       with no import map came back and killed the module. Offline now says it is offline. */
    if (req.mode === 'navigate'){
      e.respondWith((async function(){
        try { return await fetch(req, { cache: 'no-store' }); }
        catch(x){
          return new Response('<meta charset="utf-8"><body style="background:#011633;color:#eaf1f9;font:16px system-ui;padding:24px;text-align:center">مفيش نت — افتح لما النت يرجع.</body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }
      })());
      return;
    }
    /* the shell: network first, cache only when the network fails */
    if (SHELL_RE.test(u.pathname)){
      e.respondWith((async function(){
        try {
          /* NO HTTP CACHE ON THE SHELL. This was `fetch(req)`, which honours the browser's own cache — so a
             page could be served the previous index.html while the network was perfectly fine, which is the
             exact «فتحت التطبيق فلقيت نسخة قديمة» he reported. */
          const res = await fetch(req, { cache: 'no-store' });
          try { if (res && res.ok && res.type !== 'opaque'){ const c = await caches.open(SHELL_CACHE); await c.put(req, res.clone()); } } catch(x){}
          return res;
        } catch(x){
          try {
            const c = await caches.open(SHELL_CACHE);
            const hit = await c.match(req, { ignoreSearch: true });
            if (hit) return hit;
          } catch(y){}
          return new Response('<meta charset="utf-8"><body style="background:#011633;color:#eaf1f9;font:16px system-ui;padding:24px;text-align:center">مفيش نت ومفيش نسخة محفوظة — افتح لما النت يرجع.</body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }
      })());
      return;
    }
    return;                                          /* everything else stays network-fresh */
  }
  const v = u.searchParams.get('v') || '';
  if (!v) return;                                    /* unversioned: never cache it */
  const MK = new URL('__castv', self.registration.scope).href;
  e.respondWith((async function(){
    try {
      let c = await caches.open(CAST_CACHE);
      const marker = await c.match(MK);
      const cur = marker ? await marker.text() : '';
      if (cur && cur !== v){ await caches.delete(CAST_CACHE); c = await caches.open(CAST_CACHE); }
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      try {
        if (res && res.ok){
          await c.put(req, res.clone());
          const m2 = await c.match(MK);
          const cur2 = m2 ? await m2.text() : '';
          if (cur2 !== v) await c.put(MK, new Response(v));
        }
      } catch(x){}
      return res;
    } catch(x){
      return fetch(req);
    }
  })());
});
