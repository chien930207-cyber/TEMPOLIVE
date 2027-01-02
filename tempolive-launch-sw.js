/* TEMPOLIVE Service Worker (launch-r2-offline):
   Confined to this app's base directory. Network-first with CacheStorage fallback
   so solo metronome, setlists, and rhythm practice open offline as a PWA.
   Handles Cloudflare Pages pretty URLs (no 308 redirected responses in cache).
   Never reads, writes, or deletes sibling-app caches. */
'use strict';

const OWN_BASE = new URL('./', self.location.href);
const ROOT = OWN_BASE.pathname;
const EXPECTED_SCOPE = OWN_BASE.href;
const CACHE_NAME = 'tempolive-app-v2.6.0-r24';

const ENTRY_PATHS = new Set([
  ROOT,
  ROOT + 'index.html'
]);
const GAME_PATHS = new Set([
  ROOT + 'rhythm-game',
  ROOT + 'rhythm-game.html'
]);

const PRECACHE_ASSETS = [
  '',
  'rhythm-game',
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
  'scripts/migrate.js',
  'scripts/analytics.js',
  'app-icon-192.png',
  'app-icon-512.png',
  'apple-touch-icon.png',
  'tempolive-cover.png',
  'tempolive-share-preview.png',
  'favicon.ico'
].map(asset => new URL(asset, OWN_BASE).href);

function cleanResponse(res) {
  if (!res || !res.redirected)
    return res;
  const headers = new Headers(res.headers);
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers
  });
}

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
            .then(res => (res && res.ok ? cache.put(url, cleanResponse(res)) : null))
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

    if (request.mode === 'navigate' && GAME_PATHS.has(url.pathname)) {
      event.respondWith(loadGame(url));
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
  const target = new URL('./', OWN_BASE);
  target.search = from.search;
  const cacheKey = OWN_BASE.href;

  try {
    const response = await fetch(target.href, {
      cache: 'no-store',
      redirect: 'follow',
      credentials: 'same-origin',
      headers: { Accept: 'text/html' }
    });
    if (!response.ok)
      throw new Error('Invalid entry response');
    const source = await response.clone().text();
    if (!isTempoliveHtml(source))
      throw new Error('Wrong application content');
    const clean = new Response(source, {
      status: response.status,
      statusText: response.statusText,
      headers: new Headers(response.headers)
    });
    const cache = await caches.open(CACHE_NAME);
    cache.put(cacheKey, clean.clone()).catch(() => null);
    return clean;
  }
  catch (error) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(cacheKey) || await cache.match(new URL('index.html', OWN_BASE).href);
    if (cached)
      return cleanResponse(cached);
    return new Response(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TEMPOLIVE</title><body style="font-family:system-ui,sans-serif;padding:24px;line-height:1.6"><h1>TEMPOLIVE 暫時無法連線</h1><p>首次開啟需要網路下載離線資源，連上網路後請重新開啟此頁面。</p></body>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
    );
  }
}

async function loadGame(from) {
  const cacheKey = new URL('rhythm-game', OWN_BASE).href;
  const altKey = new URL('rhythm-game.html', OWN_BASE).href;
  const target = new URL(from.pathname.endsWith('.html') ? 'rhythm-game.html' : 'rhythm-game', OWN_BASE);
  target.search = from.search;
  try {
    const response = await fetch(target.href, {
      cache: 'no-store',
      redirect: 'follow',
      credentials: 'same-origin',
      headers: { Accept: 'text/html' }
    });
    if (!response.ok)
      throw new Error('Invalid game response');
    const source = await response.clone().text();
    const clean = new Response(source, {
      status: response.status,
      statusText: response.statusText,
      headers: new Headers(response.headers)
    });
    const cache = await caches.open(CACHE_NAME);
    cache.put(cacheKey, clean.clone()).catch(() => null);
    return clean;
  }
  catch (error) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(cacheKey) || await cache.match(altKey);
    if (cached)
      return cleanResponse(cached);
    return new Response(
      '<!doctype html><meta charset="utf-8"><title>TEMPOLIVE</title><body style="font-family:system-ui,sans-serif;padding:24px;text-align:center"><p>離線中尚無遊戲快取，連上網路後開啟一次即可離線遊玩。</p></body>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
    );
  }
}

async function networkFirstAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: 'no-cache', credentials: 'same-origin' });
    if (response && response.ok && response.type === 'basic') {
      cache.put(request.url, cleanResponse(response.clone())).catch(() => null);
      return response;
    }
    const cached = await cache.match(request.url) || await cache.match(request, { ignoreSearch: true });
    return cached ? cleanResponse(cached) : response;
  }
  catch (error) {
    const cached = await cache.match(request.url) || await cache.match(request, { ignoreSearch: true });
    if (cached)
      return cleanResponse(cached);
    throw error;
  }
}
