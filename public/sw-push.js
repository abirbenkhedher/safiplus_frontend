// ============================================================
// Safiteck — service worker des notifications push
// Reçoit le rappel des réparations en retard même quand l'application est fermée.
// ============================================================
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || 'Safiteck';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: '/logo.png',
    badge: '/logo.png',
    tag: data.tag || 'safiteck',
    renotify: true,            // son / vibration à chaque rappel (remplace le précédent)
    requireInteraction: true,  // reste affichée jusqu'au clic (PC)
    vibrate: [300, 150, 300, 150, 300],
    data: { url: data.url || '/' },
  }));
});

// Clic : ouvre Safiteck (ou ramène l'onglet déjà ouvert) → la popup des retards s'affiche
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const ouverte = fenetres.find((c) => c.url.startsWith(self.location.origin));
    if (ouverte) {
      await ouverte.focus();
      try { await ouverte.navigate(url); } catch { /* navigation refusée : l'onglet est au moins au premier plan */ }
      return;
    }
    await self.clients.openWindow(url);
  })());
});
