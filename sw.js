/* Majaal office: service worker. It does two things: shows a push as a phone notification, and
   brings the app forward when the notification is tapped. It caches nothing. */
/* SW_VERSION: bump this line whenever this file changes. The page registers sw.js?v=SW_VERSION, so a new
   version string makes the browser fetch and activate a new worker instead of running a cached one. */
self.SW_VERSION = 'v22-20261216-0005';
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
const CAST_CACHE = 'mj-cast';
const CAST_ASSET = /\/assets\/(bodies|faces)\//;
const CAST_CLIP = /\/assets\/(walk|idle|sit_m|sit_f)\.glb$/;
function isCastAsset(u){ return CAST_ASSET.test(u.pathname) || CAST_CLIP.test(u.pathname); }
self.addEventListener('fetch', function(e){
  const req = e.request;
  if (!req || req.method !== 'GET') return;
  let u; try { u = new URL(req.url); } catch(x){ return; }
  if (u.origin !== self.location.origin) return;
  if (!isCastAsset(u)) return;                       /* everything else stays network-fresh */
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
