/* Majaal office: service worker. It does two things: shows a push as a phone notification, and
   brings the app forward when the notification is tapped. It caches nothing. */
/* SW_VERSION: bump this line whenever this file changes. The page registers sw.js?v=SW_VERSION, so a new
   version string makes the browser fetch and activate a new worker instead of running a cached one. */
self.SW_VERSION = 'v13-20261215-2012';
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
