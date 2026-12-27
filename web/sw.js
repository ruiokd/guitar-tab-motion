const CACHE = 'gtm-v3';
const ASSETS = ['./', './index.html', './js/model.js', './js/importers.js', './js/ocr.js', './js/transcribe.js', './js/decrypt.js', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
});
// 网络优先，失败再落缓存：页面/脚本更新能立刻生效，断网仍可用
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(r => {
        const copy = r.clone();
        caches.open(CACHE).then(c => { if (r.ok) c.put(e.request, copy).catch(() => {}); });
        return r;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
