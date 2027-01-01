self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Toolso.me Relay', {
      body: 'A transfer is waiting in your inbox.',
      icon: '/images/extensions/icons/online-clipboard.png',
      tag: 'relay-inbox'
    })
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/relay/app#inbox'));
});
