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
    icon: 'icon192.png', badge: 'icon192.png', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++){ if ('focus' in list[i]) return list[i].focus(); }
    return self.clients.openWindow(url);
  }));
});
