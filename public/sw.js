/*
 * The service worker that makes প্রত্নকোষ installable and readable offline.
 *
 * - Pages: fetched from the network first, so they're always current when online. Each one that
 *   can be stored is kept, so pages you've opened before still open offline. Pages the server marks
 *   "no-store", such as search results and anything behind a sign-in, are never kept.
 * - The site's own scripts and styles (/_next/static) never change once built, so they come from
 *   the cache first. Fonts and icons come from the cache and update in the background.
 * - The Unicode section's data (/unicode/**.json) and its fonts (/fonts/unicode, /fonts/cuneiform), and the reading pages' picked fonts (/fonts/reader), are kept as they're
 *   opened, and refreshed in the background, so the blocks, characters and lists you've looked at
 *   work offline. The Unicode pages stand in for each other offline: any saved copy of the map opens
 *   at the character in the address, which the page reads for itself.
 * - Offline, a page that was never opened shows /offline, which lists the ones that were.
 *
 * Saving a copy never stands between the reader and the page: it happens after the response is
 * handed over, and if it fails, the page still shows. Only a network that really can't be reached,
 * twice, gives the saved copy or /offline.
 *
 * Raise VERSION to throw away everything an older version kept.
 */
const VERSION = "3";
const PAGES = `pratnakosha-pages-${VERSION}`;
const ASSETS = `pratnakosha-assets-${VERSION}`;
const FONTS = `pratnakosha-fonts-${VERSION}`;
const UNICODE = `pratnakosha-unicode-${VERSION}`;
const KEEP = [PAGES, ASSETS, FONTS, UNICODE];
const OFFLINE = "/offline";
const MAX_PAGES = 80;
// Scripts and styles from older deploys stay for pages kept from then, up to this many files.
const MAX_ASSETS = 400;
// Unicode data files run from a few kilobytes to a megabyte or two; this keeps a long browse to tens of megabytes.
const MAX_UNICODE = 300;
const ICONS = ["/manifest.webmanifest", "/icon.svg", "/icons/icon-192.png", "/icons/icon-512.png"];

/**
 * How a request is answered: "page", "static", "asset", "unicode", "font-css", "font", or "network" for
 * anything left to the browser. Kept apart from the rest so it can be tested.
 */
function route(url, mode, origin) {
  if (url.origin === origin) {
    if (mode === "navigate") return "page";
    if (url.pathname.startsWith("/_next/static/")) return "static";
    if (/^\/(icons\/|brand\/|icon\.svg|apple-icon|manifest\.webmanifest)/.test(url.pathname)) return "asset";
    if (/^\/unicode\/.+\.json$/.test(url.pathname) || /^\/fonts\/(unicode|cuneiform|reader)\//.test(url.pathname)) return "unicode";
    // Everything else, such as the data a page fetches as you move around the site, goes to the
    // network. Offline, the site then loads the page itself, which the "page" rule answers.
    return "network";
  }
  if (url.hostname === "fonts.googleapis.com") return "font-css";
  if (url.hostname === "fonts.gstatic.com") return "font";
  return "network";
}

/** Whether a saved copy of this Unicode map page can open another character: the map and its characters. */
function isMapPage(pathname) {
  return pathname === "/unicode" || /^\/unicode\/(?!credits$|rsindex$|inspect$|cuneify$|bijoy$)[^/]+$/.test(pathname);
}

/** Keeps a file, without letting one that's missing stop the worker from installing. */
const keep = (cache, url) => cache.add(new Request(url, { cache: "reload" })).catch(() => undefined);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const [pages, assets] = await Promise.all([caches.open(PAGES), caches.open(ASSETS)]);
      await Promise.all([keep(pages, OFFLINE), ...ICONS.map((url) => keep(assets, url))]);
      // The offline page's own scripts and styles too, so it works, and lists saved entries, offline.
      const offline = await pages.match(OFFLINE);
      const html = offline ? await offline.clone().text() : "";
      const files = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []);
      await Promise.all([...files].map((url) => keep(assets, url)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("pratnakosha-") && !KEEP.includes(name)) await caches.delete(name);
      }
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })()
  );
});

/** Whether the server lets this response be stored. */
function storable(response) {
  if (!response || !response.ok || response.type === "opaqueredirect") return false;
  const control = response.headers.get("Cache-Control") || "";
  return !/no-store|private/i.test(control);
}

/** Keeps a cache to its most recent `max` files, oldest out first, never the offline page. */
async function trim(cache, max) {
  const keys = (await cache.keys()).filter((request) => new URL(request.url).pathname !== OFFLINE);
  for (const request of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(request);
}

/** Saves a copy for later, in the background; a failure, such as a full disk, only means no copy. */
function save(event, cacheName, request, response, max) {
  const copy = response.clone();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      // Delete first, so a page opened again moves to the end and is trimmed last.
      await cache.delete(request);
      await cache.put(request, copy);
      await trim(cache, max);
    })().catch(() => undefined)
  );
}

/** The network's answer, or the browser's head start on it; tried twice before giving up. */
async function fromNetwork(event) {
  try {
    const preloaded = await Promise.resolve(event.preloadResponse).catch(() => undefined);
    if (preloaded) return preloaded;
    return await fetch(event.request);
  } catch {
    // Mobile connections drop for a moment; one more try after a short wait.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return fetch(event.request);
  }
}

/** A saved page for a request offline: itself, or for the Unicode pages, one that can stand in for it. */
async function savedPage(cache, request) {
  const exact = await cache.match(request);
  if (exact) return exact;
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith("/unicode") && pathname !== "/lipi/han") return undefined;
  // The study page and the map keep their place in the query (?radical=72, ?text=…), which the page reads.
  const withoutQuery = await cache.match(request, { ignoreSearch: true });
  if (withoutQuery) return withoutQuery;
  if (!isMapPage(pathname)) return undefined;
  // Any saved copy of the map will do: the page opens at the character in the address.
  for (const key of await cache.keys()) {
    if (isMapPage(new URL(key.url).pathname)) return cache.match(key);
  }
  return undefined;
}

async function page(event) {
  let response;
  try {
    response = await fromNetwork(event);
  } catch {
    const cache = await caches.open(PAGES);
    return (await savedPage(cache, event.request)) || (await cache.match(OFFLINE)) || Response.error();
  }
  if (storable(response)) save(event, PAGES, event.request, response, MAX_PAGES);
  // A character's page is made on request and isn't kept, so the map's own page is kept once instead,
  // to stand in for every character offline.
  if (response.ok && isMapPage(new URL(event.request.url).pathname)) event.waitUntil(keepMap().catch(() => undefined));
  return response;
}

/** Saves /unicode, if it isn't saved yet. */
async function keepMap() {
  const cache = await caches.open(PAGES);
  if (await cache.match("/unicode")) return;
  const response = await fetch("/unicode");
  if (storable(response)) await cache.put("/unicode", response);
}

async function cacheFirst(event, name) {
  const cache = await caches.open(name);
  const cached = await cache.match(event.request).catch(() => undefined);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.ok || response.type === "opaque") save(event, name, event.request, response, MAX_ASSETS);
  return response;
}

async function staleWhileRevalidate(event, name, max = MAX_ASSETS) {
  const cache = await caches.open(name);
  const cached = await cache.match(event.request).catch(() => undefined);
  const fresh = fetch(event.request)
    .then((response) => {
      if (response.ok || response.type === "opaque") save(event, name, event.request, response, max);
      return response;
    })
    .catch(() => cached);
  if (cached) {
    event.waitUntil(fresh.catch(() => undefined));
    return cached;
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  switch (route(new URL(request.url), request.mode, self.location.origin)) {
    case "page":
      return event.respondWith(page(event));
    case "static":
      return event.respondWith(cacheFirst(event, ASSETS));
    case "asset":
      return event.respondWith(staleWhileRevalidate(event, ASSETS));
    case "unicode":
      return event.respondWith(staleWhileRevalidate(event, UNICODE, MAX_UNICODE));
    case "font-css":
      return event.respondWith(staleWhileRevalidate(event, FONTS));
    case "font":
      return event.respondWith(cacheFirst(event, FONTS));
  }
});
