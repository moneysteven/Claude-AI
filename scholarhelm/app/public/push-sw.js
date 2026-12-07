// ScholarHelm JA - lock-screen alerts (web push), loaded by the service worker.
// The alert shows only a general line: no names or details appear on the
// lock screen. The person opens the app to read it.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  const title = typeof data.title === 'string' ? data.title.slice(0, 80) : 'ScholarHelm JA';
  const body = typeof data.body === 'string' ? data.body.slice(0, 200) : 'You have a new alert. Open the app to read it.';
  const link = typeof data.link === 'string' && data.link.startsWith('/') && !data.link.startsWith('//') ? data.link : '/notifications';
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'scholarhelm',
    data: { link },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || '/notifications';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) {
        await c.focus();
        if ('navigate' in c) await c.navigate(link);
        return;
      }
    }
    await self.clients.openWindow(link);
  })());
});
