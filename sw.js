/* Majaal office: service worker. It does two things: shows a push as a phone notification, and
   brings the app forward when the notification is tapped. It caches nothing. */
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function(e){
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'مجال أجنسي', body: e.data ? e.data.text() : '' }; }
  var title = d.title || 'مجال أجنسي';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '', tag: d.tag || 'majaal', renotify: true, lang: 'ar', dir: 'rtl',
    icon: 'icon192.png', badge: 'icon192.png', data: { url: d.url || './', ref: d.ref || '', refKind: d.refKind || '' }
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
