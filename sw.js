/* عامل الخدمة: يحفظ واجهة التطبيق ليفتح بسرعة وبدون إنترنت.
   النتائج نفسها لا تُحفظ أبداً — تُجلب من الخادم في كل مرة. */
const CACHE = 'results-app-v94';
const SHELL = ['./', './index.html', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './lib/jspdf.umd.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // الخادم والنتائج: بدون تخزين
  if (url.pathname.indexOf('/demo/') >= 0) return;   // النسخة التجريبية لها عاملها الخاص ولا تُخلط بالتطبيق
  // الصفحة: الشبكة أولاً (لتصل التحديثات) ثم النسخة المحفوظة عند انقطاع الإنترنت
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

/* 🔔 تنبيهات الجوال (تصل من Firebase Cloud Messaging) — تُعرض على شاشة الجوال حتى لو كان التطبيق مغلقاً */
self.addEventListener('push', e => {
  let j = {}; try { j = e.data ? e.data.json() : {}; } catch (x) { j = { data: { title: e.data ? e.data.text() : '' } }; }
  const d = j.data || {}, n = j.notification || {};
  const title = d.title || n.title || 'بوابة السفر الإلكترونية', body = d.body || n.body || 'لديك تنبيه جديد من المدرسة.';
  e.waitUntil(self.registration.showNotification(title, {
    body, icon: './icons/icon-192.png', badge: './icons/icon-192.png', dir: 'rtl', lang: 'ar',
    tag: d.tag || 'alsafar', renotify: true, data: { url: './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) return c.focus();
    return clients.openWindow(self.registration.scope);
  }));
});
