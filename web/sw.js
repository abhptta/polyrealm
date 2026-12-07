/*! Copyright (c) 2026 PolyRealm. All rights reserved. */
// PolyRealm service worker: makes the home-screen web app work offline.
// Network first (friends get updates when online), cache as the offline fallback.
// Bump CACHE when releasing so old files are dropped.
const CACHE = 'polyrealm-1.0.0-rc1';
const SHELL = [
  './',
  'index.html',
  'manifest.json',
  'share.html',
  'css/style.css',
  'icon.png',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'js/config.js',
  'js/prefs.js',
  'js/i18n.js',
  'js/icons.js',
  'js/maps.js',
  'js/state.js',
  'js/map.js',
  'js/game.js',
  'js/vision.js',
  'js/naval.js',
  'js/panel.js',
  'js/tech.js',
  'js/rewards.js',
  'js/structures.js', 'js/stats.js', 'js/achievements.js', 'js/daily.js', 'js/dominion.js', 'js/online.js',
  'js/ai.js',
  'js/render.js',
  'js/soldiers.js',
  'js/anim.js',
  'js/sound.js',
  'js/input.js',
  'js/save.js',
  'js/hotseat.js',
  'js/tutorial.js',
  'js/tips.js',
  'js/codex.js',
  'js/realmlist.js',
  'js/main.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Never cache or intercept GoatCounter: a failed or offline count must not
  // take over the request, and analytics must not enter the game shell cache.
  if (u.hostname === 'gc.zgo.at' || u.hostname === 'goatcounter.com' || u.hostname.endsWith('.goatcounter.com')) return;
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request)
    .then(res => {
      const copy = res.clone();
      if (res.ok) caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
