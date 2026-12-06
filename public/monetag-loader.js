/* Monetag live service-worker integration (Zone 12103915) */
try {
  self.options = {
    domain: '5gvci.com',
    zoneId: 12103915,
  };
  self.lary = '';
  if (typeof self !== 'undefined' && typeof self.importScripts === 'function') {
    self.importScripts('https://5gvci.com/act/files/service-worker.min.js?r=sw');
  }
} catch (_err) {
  // Non-blocking fallback when offline or restricted by browser content filters
}
