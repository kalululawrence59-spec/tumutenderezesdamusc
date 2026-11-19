// KAZINGA CASE SAGA movies ug - Background Upload & Top-of-Device Notification Service Worker

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || !data.type) return;

  if (data.type === 'KEEP_ALIVE_PING') {
    if (event.source && event.source.postMessage) {
      event.source.postMessage({ type: 'KEEP_ALIVE_PONG', timestamp: Date.now() });
    }
    return;
  }

  if (data.type === 'UPLOAD_PROGRESS_NOTIFICATION') {
    const { title, fileName, percent, bytesMB, totalMB, speedMBps, state } = data.payload || {};
    if (!self.registration || !self.registration.showNotification) return;

    let notifTitle = `⬆️ Uploading ${percent}% • ${title || fileName || 'Video'}`;
    let notifBody = `${bytesMB || '0 MB'} / ${totalMB || '0 MB'}${speedMBps ? ` • ${speedMBps} MB/s` : ''} — Running in background`;

    if (state === 'waiting_network') {
      notifTitle = `📡 Paused at ${percent}% (Waiting for Network)`;
      notifBody = `${title || fileName} — Will auto-resume from ${bytesMB} when online`;
    } else if (state === 'paused') {
      notifTitle = `⏸️ Upload Paused at ${percent}%`;
      notifBody = `${title || fileName} (${bytesMB} / ${totalMB}) — Tap to resume`;
    }

    event.waitUntil(
      self.registration
        .showNotification(notifTitle, {
          body: notifBody,
          icon: '/icon.svg',
          badge: '/icon.svg',
          tag: 'kazinga-active-upload',
          renotify: false,
          silent: true,
          requireInteraction: true,
          data: { url: '/?tab=admin' }
        })
        .catch(() => {})
    );
  }

  if (data.type === 'UPLOAD_COMPLETE_NOTIFICATION') {
    const { title, fileName, streamUrl } = data.payload || {};
    if (!self.registration || !self.registration.showNotification) return;

    event.waitUntil(
      self.registration
        .showNotification(`✅ Upload 100% Complete: ${title || fileName}`, {
          body: `Video upload finished in background! Tap to generate or copy your streaming link.`,
          icon: '/icon.svg',
          badge: '/icon.svg',
          tag: 'kazinga-active-upload',
          renotify: true,
          silent: false,
          data: { url: '/?tab=admin', streamUrl }
        })
        .catch(() => {})
    );
  }

  if (data.type === 'UPLOAD_DISMISS_NOTIFICATION') {
    if (!self.registration || !self.registration.getNotifications) return;
    event.waitUntil(
      self.registration
        .getNotifications({ tag: 'kazinga-active-upload' })
        .then((list) => list.forEach((n) => n.close()))
        .catch(() => {})
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(event.notification.data?.url || '/');
      }
    })
  );
});
