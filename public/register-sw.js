(function () {
  if (!('serviceWorker' in navigator)) return;

  var isSecure =
    location.protocol === 'https:' ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1';

  if (!isSecure) return;

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {
      // Service worker registration is progressive enhancement; ignore failures silently
    });
  });
})();
