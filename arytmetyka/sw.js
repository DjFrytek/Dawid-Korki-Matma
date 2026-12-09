// Działanie bez internetu: najpierw sieć (żeby zawsze była najnowsza wersja), a bez sieci – kopia z pamięci.
const CACHE = 'arytmetyka-v10';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/main.js', 'js/state.js', 'js/levels.js', 'js/adaptive.js', 'js/choices.js', 'js/hints.js', 'js/sound.js',
  'js/rewards.js', 'js/ladder.js', 'js/screens/free.js', 'js/ui.js', 'js/flow.js', 'js/nav.js', 'js/sync.js',
  'js/screens/common.js', 'js/screens/home.js', 'js/screens/train.js', 'js/screens/rewardsui.js',
  'js/screens/games.js', 'js/screens/stats.js', 'js/screens/profile.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;            // kopie zapasowe (POST) idą prosto do sieci
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const font = url.host.includes('fonts.g');
  if (!same && !font) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
