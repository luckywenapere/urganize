/* Urganize service worker — offline app shell (NEXT_PUBLIC_FEATURE_OFFLINE
 * on). Registered at the same scope ('/') as the push-only public/sw.js —
 * see that file's header for how the two coexist and how the flag rolls
 * back cleanly.
 *
 * What this DOES cache: same-origin static assets, images, the manifest,
 * and successfully-rendered HTML navigations — enough that a page you've
 * already opened once still opens with the app chrome intact when offline.
 *
 * What this NEVER caches: anything under /api/. Data belongs to the
 * store/localStorage layer (see lib/offline/network-error.ts and the
 * store-level cache-first hydration it protects) — a service-worker cache
 * of an API response would fight that layer's own auth and staleness
 * rules, and every real mutation needs a real round trip anyway. Only GET
 * requests to our own origin are ever inspected; everything else (POST/
 * PATCH/DELETE, and any cross-origin request — Supabase, PostHog) passes
 * straight through untouched.
 */

importScripts('/sw-push.js');
importScripts('/sw-share-target.js');

// Versioned to the deployment (2026-10-15, perf pass URG-314). The page
// registers this script as /sw-offline.js?v=<build id> (lib/offline/register.ts,
// NEXT_PUBLIC_BUILD_ID from next.config.js), so every deploy is a new script
// URL: the browser installs a fresh worker, and activate below deletes every
// cache an older build left behind. 'v1' only when loaded without a version
// (local dev, tests).
const CACHE_VERSION = (() => {
  try {
    return new URLSearchParams((self.location && self.location.search) || '').get('v') || 'v1';
  } catch {
    return 'v1';
  }
})();
const HTML_CACHE = `urganize-offline-html-${CACHE_VERSION}`;
const ASSET_CACHE = `urganize-offline-assets-${CACHE_VERSION}`;
// In-app (client-side) navigations fetch a React Server Component payload
// (`?_rsc=…`) rather than a document. Without keeping those, tapping a link
// offline fails the fetch and Next falls back to a full page load.
const RSC_CACHE = `urganize-offline-rsc-${CACHE_VERSION}`;
const CURRENT_CACHES = new Set([HTML_CACHE, ASSET_CACHE, RSC_CACHE]);
const OFFLINE_CACHE_PREFIX = 'urganize-offline-';

// A page that must never resolve to the dashboard's chrome offline — each
// is a link handed to someone outside the team (a press contact, a
// collaborator submitting credits, a fan, a curator, a fresh visitor) and
// showing them somebody's workspace would be a privacy failure, not a
// convenience.
const PUBLIC_ONLY_PREFIXES = ['/epk/', '/credits/', '/capture/', '/curator', '/login', '/join', '/invite'];

// Signed-in app chrome — an unrecognized URL under these prefixes (or the
// root) falls back to the cached dashboard shell rather than a dead end,
// since navigating deeper into the app almost always means "take me
// somewhere inside it," not "show me this exact page."
// The workspace pages, repeated from lib/workspace-paths.ts (this file cannot
// import); lib/workspace-paths.test.ts keeps the two lists equal. The site root
// is not one of them: on urganize.co it is the marketing home (#1615).
const WORKSPACE_SEGMENTS = ['account', 'activities', 'artistes', 'cancel', 'chappi', 'crew', 'distro', 'drops', 'fans', 'front-desk', 'funds', 'home', 'moves', 'notes', 'opportunities', 'plug', 'push', 'relationships', 'sessions', 'team', 'trash'];
const APP_CHROME_PREFIXES = [...WORKSPACE_SEGMENTS.map((name) => '/' + name), '/settings', '/admin'];

// Room for every nav destination the page warms (see lib/prefetch-routes.ts)
// plus the pages the user has actually opened.
const MAX_CACHED_HTML_ENTRIES = 40;
const MAX_CACHED_RSC_ENTRIES = 80;
const NAVIGATION_TIMEOUT_MS = 5000;

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>You're offline — Urganize</title>
<style>
  @font-face { font-family: 'DM Sans'; font-weight: 400; src: url(/email/fonts/dm-sans-regular.woff2); }
  @font-face { font-family: 'DM Sans'; font-weight: 700; src: url(/email/fonts/dm-sans-bold.woff2); }
  html, body { height: 100%; margin: 0; }
  body {
    display: flex; align-items: center; justify-content: center;
    background: #0d120e; color: #e9efe9;
    font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    text-align: center; padding: 24px; box-sizing: border-box;
  }
  main { max-width: 360px; }
  h1 { font-size: 20px; margin: 0 0 8px; }
  p { font-size: 14px; line-height: 1.5; color: #9fb0a3; margin: 0 0 20px; }
  button {
    font: inherit; font-weight: 600; padding: 10px 20px; border-radius: 999px;
    border: none; background: #7fd99a; color: #0d120e; cursor: pointer;
  }
</style>
</head>
<body>
<main>
  <h1>You're offline</h1>
  <p>This page hasn't been opened before, so there's nothing saved to show. Reconnect and try again.</p>
  <button onclick="location.reload()">Try again</button>
</main>
</body>
</html>`;

function offlineResponse() {
  return new Response(OFFLINE_HTML, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function isPublicOnlyPath(pathname) {
  return PUBLIC_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isAppChromePath(pathname) {
  return APP_CHROME_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'));
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const excess = keys.length - maxEntries;
  if (excess <= 0) return;
  // Cache.keys() returns insertion order in every engine that matters here
  // (Chromium, Firefox, Safari) — good enough for "drop the oldest few,"
  // which is the only property this needs.
  await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
}

// ---------------------------------------------------------------------------
// Stale-while-revalidate app shell (2026-10-15, perf pass URG-314).
//
// Navigations used to be network-first with a 5s timeout, so every visit on a
// slow phone waited on the network for HTML the device already had. Now a
// signed-in app page that is a STATIC prerendered shell (Vercel marks those
// `x-nextjs-prerender: 1`; they are byte-identical for every account, since
// all user data loads client-side through /api and Supabase) is answered from
// the device at once and refreshed in the background for next time.
//
// Rules that keep this safe:
// - Only APP_CHROME_PREFIXES, never PUBLIC_ONLY_PREFIXES (/login included),
//   never /api/*, never a dynamic (server-rendered) page: those stay
//   network-first exactly as before.
// - Only a copy stamped with THIS worker's build (`x-urg-build`, set by
//   next.config.js headers()) is served stale. A copy from another build
//   names chunks that may be gone, so it is dropped instead of served.
// - When the background refresh sees a NEWER build, nothing new is stored
//   under this build's cache: the stale entry is deleted, so the next visit
//   goes to the network, loads the new HTML, registers the new worker and
//   purges these caches.
// - Responses marked private / no-store are never stored.
// - Sign-out clears every cache (lib/offline/register.ts clearAppCaches), and
//   lib/chunk-recovery's reload purges the page caches first (purge-pages),
//   so a recovery reload can never be answered by the stale shell it is
//   recovering from.
// ---------------------------------------------------------------------------

function header(response, name) {
  try {
    return (response && response.headers && response.headers.get(name)) || null;
  } catch {
    return null;
  }
}

function isStorable(response) {
  if (!response || !response.ok || response.type !== 'basic') return false;
  const cacheControl = header(response, 'cache-control') || '';
  if (/no-store|private/i.test(cacheControl)) return false;
  // A response stamped by another build must not live in this build's cache.
  const build = header(response, 'x-urg-build');
  if (build && CACHE_VERSION !== 'v1' && build !== CACHE_VERSION) return false;
  return true;
}

function isServableShell(response) {
  return (
    header(response, 'x-nextjs-prerender') === '1' &&
    (CACHE_VERSION === 'v1' || header(response, 'x-urg-build') === CACHE_VERSION)
  );
}

// The build id a newer page was stamped with, or null.
function newerBuild(response) {
  const build = header(response, 'x-urg-build');
  return build && CACHE_VERSION !== 'v1' && build !== CACHE_VERSION ? build : null;
}

// A new version is out and this open is still on the old one. Fetch the files
// the new page names now, in the background, so the next open does not wait for
// them on a slow line (#1786). They go under the new build's own cache name,
// which its worker keeps when it takes over. Files that did not change are
// already on the device. Skipped on Data Saver; a failure only means the next
// open downloads that file itself.
async function warmNextBuild(response) {
  const build = newerBuild(response);
  if (!build || (self.navigator && self.navigator.connection && self.navigator.connection.saveData)) return;
  const html = await response.text();
  // Vercel adds ?dpl=<deployment> to every file. The page asks for the full
  // address, so that is what has to be stored.
  const files = [
    ...new Set(html.match(/\/_next\/static\/[A-Za-z0-9_.~/-]+\.(?:js|css|woff2)(?:\?dpl=[A-Za-z0-9_-]+)?/g) || []),
  ];
  const next = await caches.open(`${OFFLINE_CACHE_PREFIX}assets-${build}`);
  for (const file of files) {
    try {
      // The name carries a hash of the content, so an older build's copy is the same file.
      const held = await caches.match(file, { ignoreSearch: true });
      const copy = held || (await fetch(file));
      if (copy && copy.ok) await next.put(file, copy.clone());
    } catch {
      // Best effort.
    }
  }
}

async function revalidateShell(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(HTML_CACHE);
    if (isStorable(response)) {
      await cache.put(request, response.clone());
      trimCache(HTML_CACHE, MAX_CACHED_HTML_ENTRIES);
    } else if (response && response.ok) {
      // A newer deploy (or a page that stopped being cacheable): drop the
      // stale copy so the next visit is a real network load.
      await cache.delete(request);
      await warmNextBuild(response);
    }
  } catch {
    // Offline: keep the copy we have.
  }
}

async function purgePageCaches() {
  await Promise.all([caches.delete(HTML_CACHE), caches.delete(RSC_CACHE)]);
}

async function handleNavigation(request, event) {
  const url = new URL(request.url);

  if (isAppChromePath(url.pathname) && !isPublicOnlyPath(url.pathname)) {
    const cache = await caches.open(HTML_CACHE);
    const cached = await cache.match(request);
    if (cached && isServableShell(cached)) {
      const refresh = revalidateShell(request);
      if (event && typeof event.waitUntil === 'function') event.waitUntil(refresh);
      return cached;
    }
  }

  try {
    const response = await withTimeout(fetch(request), NAVIGATION_TIMEOUT_MS);
    if (isStorable(response)) {
      const cache = await caches.open(HTML_CACHE);
      cache.put(request, response.clone());
      trimCache(HTML_CACHE, MAX_CACHED_HTML_ENTRIES);
    }
    return response;
  } catch {
    // Network failed or timed out. Prefer an exact cached copy of THIS
    // page (a page the user has genuinely already opened) over the
    // dashboard-shell fallback below.
    const exact = await caches.match(request, { ignoreSearch: false });
    if (exact) return exact;

    if (isPublicOnlyPath(url.pathname)) {
      return offlineResponse();
    }

    if (isAppChromePath(url.pathname)) {
      const shell = await caches.match('/home');
      if (shell) return shell;
    }

    return offlineResponse();
  }
}

// Network first, so online behaviour is exactly what it was; the cached copy
// only answers when the network fails. Vary is ignored on lookup because the
// router state header differs between a prefetch and the click that follows.
// A link preload for a page outside the app (the marketing site shares this
// origin). Each of its pages preloads a dozen others, and storing them would
// push the app's own pages out of the capped cache (#1777).
function isSitePreload(request) {
  return Boolean(header(request, 'next-router-segment-prefetch')) && !isAppChromePath(new URL(request.url).pathname);
}

async function handleRsc(request) {
  try {
    const response = await fetch(request);
    if (isStorable(response) && !isSitePreload(request)) {
      const cache = await caches.open(RSC_CACHE);
      cache.put(request, response.clone());
      trimCache(RSC_CACHE, MAX_CACHED_RSC_ENTRIES);
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request, { ignoreVary: true });
    if (cached) return cached;
    throw error;
  }
}

// Fetch each page ahead of time so it is already on the device when the
// connection drops. Only same-origin app paths; never an API route.
async function precacheRoutes(paths) {
  const cache = await caches.open(HTML_CACHE);
  await Promise.all(
    paths.map(async (path) => {
      if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return;
      if (path.startsWith('/api/')) return;
      try {
        const response = await fetch(path, { credentials: 'same-origin' });
        if (isStorable(response)) {
          await cache.put(path, response);
        }
      } catch {
        // Best effort: a page that fails to warm is simply fetched on demand.
      }
    })
  );
  await trimCache(HTML_CACHE, MAX_CACHED_HTML_ENTRIES);
}

async function handleCacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok && response.type === 'basic') {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

async function handleStaleWhileRevalidate(request, cacheName) {
  const cached = await caches.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === 'basic') {
        caches.open(cacheName).then((cache) => cache.put(request, response.clone()));
      }
      return response;
    })
    .catch(() => undefined);
  return cached || (await network) || fetch(request);
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(OFFLINE_CACHE_PREFIX) && !CURRENT_CACHES.has(name))
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;
  // Sign-out (and any page that wants a clean slate): drop every cache.
  if (data.type === 'clear-all') {
    event.waitUntil(
      caches
        .keys()
        .then((names) =>
          Promise.all(names.filter((name) => name.startsWith(OFFLINE_CACHE_PREFIX)).map((name) => caches.delete(name)))
        )
    );
    return;
  }
  // Chunk recovery is about to reload: never answer it with a stale shell.
  if (data.type === 'purge-pages') {
    event.waitUntil(purgePageCaches());
    return;
  }
  if (data.type !== 'precache-routes' || !Array.isArray(data.paths)) return;
  event.waitUntil(precacheRoutes(data.paths));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never GET, never same-origin → never ours. In particular this leaves
  // every /api/* call, every cross-origin request (Supabase Storage,
  // PostHog), and every mutation untouched — the browser's default
  // network handling applies exactly as if this file didn't exist.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request, event));
    return;
  }

  if (url.searchParams.has('_rsc')) {
    event.respondWith(handleRsc(request));
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    // Content-hashed and immutable — safe to serve from cache forever
    // without ever re-checking the network.
    event.respondWith(handleCacheFirst(request, ASSET_CACHE));
    return;
  }

  if (url.pathname.startsWith('/images/') || url.pathname === '/manifest.webmanifest') {
    event.respondWith(handleStaleWhileRevalidate(request, ASSET_CACHE));
    return;
  }

  // Everything else (fonts served from other paths, favicons, etc.) is left
  // to the browser's own HTTP cache — deliberately not everything on the
  // origin needs to go through this worker.
});
