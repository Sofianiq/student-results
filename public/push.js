// إشعارات الهاتف: تُحمَّل داخل عامل الخدمة (workbox.importScripts في vite.config.ts). النص يصل جاهزاً من نظام اللجنة
self.addEventListener('push', (e) => {
  let m = {}
  try {
    m = e.data.json()
  } catch {
    /* بلا محتوى: إشعار عام، فالمتصفح يشترط إظهار إشعار */
  }
  const url = new URL(typeof m.url === 'string' && m.url.startsWith('./') ? m.url : './', self.registration.scope).href
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(m.title || 'بوابة الطالب', { body: m.body || 'إعلان جديد من الكلية.', icon: 'icon-192.png', badge: 'badge.png', lang: 'ar', dir: 'rtl', tag: m.tag || 'news', renotify: true, data: { url } }),
      // التطبيق مفتوح: يجلب الجديد فوراً
      self.clients.matchAll({ type: 'window' }).then((list) => list.forEach((c) => c.postMessage({ type: 'push' }))),
    ]),
  )
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const { url } = e.notification.data
  e.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (list) => {
      const c = list[0]
      if (!c) return self.clients.openWindow(url)
      c.postMessage({ type: 'open', hash: new URL(url).hash })
      return c.focus()
    }),
  )
})
