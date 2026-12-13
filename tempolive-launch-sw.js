/* TEMPOLIVE Service Worker (launch-r2-offline):
   Confined to this app's base directory. Network-first with CacheStorage fallback
   so solo metronome, setlists, and rhythm practice open offline as a PWA.
   Never reads, writes, or deletes sibling-app caches. */
'use strict';

const OWN_BASE = new URL('./', self.location.href);
const ROOT = OWN_BASE.pathname;
const EXPECTED_SCOPE = OWN_BASE.href;
const CACHE_NAME = 'tempolive-app-v2.6.0-r17';

const ENTRY_PATHS = new Set([
  ROOT,
  ROOT + 'index.html',
  ROOT + 'live.html',
  ROOT + 'tempolive.html',
  ROOT + 'tempolive-interface.html'
]);

const PRECACHE_ASSETS = [
  'index.html',
  'rhythm-game.html',
  'site.webmanifest',
  'styles/tokens.css',
  'styles/base.css',
  'styles/stage.css',
  'styles/band.css',
  'styles/dialogs.css',
  'scripts/launch-safety.js',
  'scripts/i18n.js',
  'scripts/core.js',
  'scripts/room.js',
  'scripts/ui.js',
  'scripts/band.js',
  'scripts/guide-tour.js',
  'scripts/stage-media.js',
  'scripts/qr.js',
  'scripts/prompts-tools.js',
  'scripts/recovery-dialog.js',
  'scripts/analytics.js',
  'app-icon-192.png',
  'app-icon-512.png',
  'apple-touch-icon.png',
  'icon-compare-tempolive.png',
  'tempolive-cover.png',
  'tempolive-share-preview.png',
  'favicon.ico'
].map(asset => new URL(asset, OWN_BASE).href);

const CORRECT_SCOPE =
  self.registration.scope === EXPECTED_SCOPE &&
  new URL(self.location.href).pathname === ROOT + 'tempolive-launch-sw.js';

if (CORRECT_SCOPE) {
  self.addEventListener('install', event => {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.allSettled(
        PRECACHE_ASSETS.map(url =>
          fetch(url, { cache: 'no-cache', credentials: 'same-origin' })
            .then(res => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      );
      await self.skipWaiting();
    })());
  });

  self.addEventListener('activate', event => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(key => key.startsWith('tempolive-app-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );
      await self.clients.claim();
    })());
  });

  self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET')
      return;
    const url = new URL(request.url);
    if (url.origin !== OWN_BASE.origin || !url.pathname.startsWith(ROOT))
      return;

    if (request.mode === 'navigate' && ENTRY_PATHS.has(url.pathname)) {
      event.respondWith(loadEntry(url));
      return;
    }

    if (request.mode !== 'navigate') {
      event.respondWith(networkFirstAsset(request));
    }
  });
}

function isTempoliveHtml(source) {
  return (
    /<meta\b(?=[^>]*\bname\s*=\s*["']application-name["'])(?=[^>]*\bcontent\s*=\s*["']TEMPOLIVE["'])[^>]*>/i.test(source) &&
    /<title[^>]*>\s*TEMPOLIVE(?:\s|<)/i.test(source)
  );
}

async function loadEntry(from) {
  const target = new URL('index.html', OWN_BASE);
  target.search = from.search;
  const cacheKey = new URL('index.html', OWN_BASE).href;

  try {
    const response = await fetch(target.href, {
      cache: 'no-store',
      redirect: 'manual',
      credentials: 'same-origin',
      headers: { Accept: 'text/html' }
    });
    if (!response.ok || response.type === 'opaqueredirect' || response.redirected)
      throw new Error('Invalid entry response');
    if (response.url && new URL(response.url).pathname !== ROOT + 'index.html')
      throw new Error('Wrong entry path');

    const copy = response.clone();
    const source = await copy.text();
    if (!isTempoliveHtml(source))
      throw new Error('Wrong application content');

    const cache = await caches.open(CACHE_NAME);
    await cache.put(cacheKey, response.clone());
    return response;
  }
  catch (_) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(cacheKey);
    if (cached)
      return cached;
    return safeError();
  }
}

async function networkFirstAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { credentials: 'same-origin' });
    if (response && response.ok && response.type === 'basic') {
      await cache.put(request, response.clone());
    }
    return response;
  }
  catch (_) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached)
      return cached;
    return new Response('', { status: 503, statusText: 'Offline' });
  }
}

function safeError() {
  const text = '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TEMPOLIVE</title><meta name="application-name" content="TEMPOLIVE"><style>body{font:16px/1.7 system-ui,sans-serif;max-width:32rem;margin:12vh auto;padding:24px;background:#f6f6f4;color:#181816}h1{font-size:24px}a{display:inline-block;padding:12px 20px;border:1px solid;border-radius:12px;color:inherit;text-decoration:none}small{display:block;margin-top:20px;opacity:.7}</style></head><body><h1>TEMPOLIVE</h1><p>目前離線且尚未快取主畫面。請先連上網路開啟一次 TEMPOLIVE，之後即可離線使用單人節拍器與歌單。</p><p>You are offline and the app has not been cached yet. Open TEMPOLIVE once online to enable offline solo practice and setlists.</p><a href="./index.html?launch-retry=1">重新開啟 TEMPOLIVE</a><small>launch-r2-offline · No app data was deleted.</small></body></html>';
  return new Response(text, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Tempolive-Launch': 'offline-uncached'
    }
  });
}
