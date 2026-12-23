/* Low Days service worker. Keeps the app shell and the pages the person opened ON THIS PHONE so a saved plan opens without internet.
   Nothing here talks to a server except to fetch the same pages the person asked for. Shared links, the share API and the photo reader are never cached. */
const VERSION = "ld-v1";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const PRECACHE = ["/offline", "/start", "/"];
const NEVER = [/^\/api\//, /^\/p(\/|$)/, /^\/es\/p(\/|$)/, /^\/share/, /^\/es\/share/, /^\/data\/files\//];
const MAX_PAGES = 30;

// "Remove my saved plan" must win over any copy still being saved: CLEAR bumps `epoch` (so running jobs stop writing),
// waits for them to finish, then wipes everything and answers.
let epoch = 0;
const busy = new Set();
function track(promise) {
  busy.add(promise);
  const done = () => busy.delete(promise);
  promise.then(done, done);
  return promise;
}
const wipe = async () => Promise.all((await caches.keys()).filter((k) => k.startsWith("ld-")).map((k) => caches.delete(k)));

/** Keeps a page AND the scripts, styles and fonts it needs, so it also wakes up (not just shows) with no internet. */
async function keepPageWithFiles(path) {
  const started = epoch;
  const res = await fetch(new Request(path, { cache: "reload" }));
  if (!res.ok || epoch !== started) return;
  const html = await res.clone().text();
  if (epoch !== started) return;
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  await pages.put(path, res);
  const found = new Set(html.match(/\/_next\/static\/[^"'\s\\)<>]+/g) || []);
  for (const file of [...found]) {
    if (epoch !== started) return;
    try {
      if (await assets.match(file)) continue;
      const r = await fetch(file);
      if (!r.ok) continue;
      if (file.endsWith(".css")) for (const m of (await r.clone().text()).matchAll(/url\((\/_next\/static\/[^)"']+)\)/g)) found.add(m[1]);
      await assets.put(file, r);
    } catch { /* one file failing must not stop the rest */ }
  }
  // fonts named inside the stylesheet
  for (const file of found) {
    if (epoch !== started) return;
    if (!/\.woff2?$/.test(file) || (await assets.match(file))) continue;
    try { const r = await fetch(file); if (r.ok) await assets.put(file, r); } catch { /* skip */ }
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(track(Promise.all(PRECACHE.map((u) => keepPageWithFiles(u).catch(() => undefined))).then(() => self.skipWaiting())));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("ld-") && !k.startsWith(`${VERSION}-`)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/") || /\.(?:png|svg|ico|woff2?)$/.test(url.pathname);
const allowed = (url) => !NEVER.some((re) => re.test(url.pathname));

async function trim(cache) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await cache.delete(k);
}

async function pageFirstNetwork(request) {
  const url = new URL(request.url);
  const started = epoch;
  try {
    const res = await fetch(request);
    if (res.ok && allowed(url)) {
      const copy = res.clone();
      track((async () => {
        if (epoch !== started) return;
        const cache = await caches.open(PAGES);
        if (epoch !== started) return;
        await cache.put(request, copy);
        await trim(cache);
      })().catch(() => undefined));
    }
    return res;
  } catch (err) {
    const hit = await caches.match(request);
    if (hit) return hit;
    const offline = await caches.match("/offline");
    if (offline) return offline;
    throw err;
  }
}

async function assetCacheFirst(request) {
  if (!allowed(new URL(request.url))) return fetch(request);
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    const started = epoch;
    const copy = res.clone();
    track((async () => {
      if (epoch !== started) return;
      const cache = await caches.open(ASSETS);
      if (epoch !== started) return;
      await cache.put(request, copy);
    })().catch(() => undefined));
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") { event.respondWith(pageFirstNetwork(request)); return; }
  if (isStatic(url)) event.respondWith(assetCacheFirst(request));
});

// The page asks to keep itself and the files it just loaded (so the layout and fonts also work offline).
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "CACHE_URLS" && Array.isArray(data.urls)) {
    const started = epoch;
    event.waitUntil(track((async () => {
      const assets = await caches.open(ASSETS);
      const pages = await caches.open(PAGES);
      for (const raw of data.urls) {
        if (epoch !== started) return;
        try {
          const url = new URL(raw, self.location.origin);
          if (url.origin !== self.location.origin || !allowed(url)) continue;
          const isPage = !isStatic(url);
          const cache = isPage ? pages : assets;
          if (await cache.match(url.href)) continue;
          const res = await fetch(url.href);
          if (res.ok && epoch === started) await cache.put(url.href, res);
        } catch { /* one file failing must not stop the rest */ }
      }
      if (epoch === started) await trim(pages);
    })().catch(() => undefined)));
  }
  if (data.type === "CLEAR") {
    epoch += 1;
    const port = event.ports && event.ports[0];
    event.waitUntil((async () => {
      await Promise.allSettled([...busy]);
      await wipe();
      if (port) port.postMessage({ type: "CLEARED" });
    })());
  }
});
