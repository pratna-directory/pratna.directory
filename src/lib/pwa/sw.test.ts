import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";

/** public/sw.js run in a sandbox, with just enough of a service worker's world to load, and its helpers taken out. */
function loadWorker() {
  const listeners: Record<string, (event: unknown) => void> = {};
  const sandbox: Record<string, unknown> = {
    self: { addEventListener: (type: string, listener: (event: unknown) => void) => (listeners[type] = listener), location: { origin: "https://pratna.test" } },
    URL,
    Request,
    Response,
    setTimeout,
  };
  vm.createContext(sandbox);
  const source = fs.readFileSync(path.join(process.cwd(), "public", "sw.js"), "utf8");
  vm.runInContext(`${source}\n;globalThis.__exports = { route, isMapPage, savedPage, VERSION, KEEP };`, sandbox);
  return { ...(sandbox.__exports as {
    route: (url: URL, mode: string, origin: string) => string;
    isMapPage: (pathname: string) => boolean;
    savedPage: (cache: FakeCache, request: Request) => Promise<Response | undefined>;
    VERSION: string;
    KEEP: string[];
  }), listeners };
}

/** A cache holding responses by URL, matching the way the Cache API does, with or without the query. */
class FakeCache {
  entries: Array<[string, string]>;
  constructor(entries: Array<[string, string]>) {
    this.entries = entries;
  }
  async match(request: Request | string, options: { ignoreSearch?: boolean } = {}) {
    const wanted = new URL(typeof request === "string" ? request : request.url, "https://pratna.test");
    const strip = (url: URL) => (options.ignoreSearch ? url.origin + url.pathname : url.href);
    const found = this.entries.find(([url]) => strip(new URL(url)) === strip(wanted));
    return found ? new Response(found[1]) : undefined;
  }
  async keys() {
    return this.entries.map(([url]) => new Request(url));
  }
}

const ORIGIN = "https://pratna.test";
const at = (pathname: string) => new URL(pathname, ORIGIN);

test("the worker loads and listens for install, activate and fetch", () => {
  const { listeners, KEEP, VERSION } = loadWorker();
  assert.deepEqual(Object.keys(listeners).sort(), ["activate", "fetch", "install"]);
  assert.ok(KEEP.every((name) => name.startsWith("pratnakosha-") && name.endsWith(`-${VERSION}`)));
  assert.ok(KEEP.some((name) => name.includes("unicode")));
});

test("route sends each kind of request to its strategy", () => {
  const { route } = loadWorker();
  assert.equal(route(at("/entry/sara"), "navigate", ORIGIN), "page");
  assert.equal(route(at("/unicode/U+0995"), "navigate", ORIGIN), "page");
  assert.equal(route(at("/_next/static/chunks/app.js"), "no-cors", ORIGIN), "static");
  assert.equal(route(at("/icons/icon-192.png"), "no-cors", ORIGIN), "asset");
  assert.equal(route(at("/unicode/meta.json"), "cors", ORIGIN), "unicode");
  assert.equal(route(at("/unicode/pages/0009.json"), "cors", ORIGIN), "unicode");
  assert.equal(route(at("/unicode/cjk/strokes/004E.json"), "cors", ORIGIN), "unicode");
  assert.equal(route(at("/fonts/unicode/unifont-bmp-scripts.woff2"), "cors", ORIGIN), "unicode");
  assert.equal(route(at("/fonts/unicode/fonts.css"), "no-cors", ORIGIN), "unicode");
  // The site's other data, such as a page's RSC payload, stays with the network.
  assert.equal(route(at("/unicode?_rsc=1"), "cors", ORIGIN), "network");
  assert.equal(route(at("/search-index.json"), "cors", ORIGIN), "network");
  assert.equal(route(new URL("https://fonts.googleapis.com/css2?family=Noto"), "no-cors", ORIGIN), "font-css");
  assert.equal(route(new URL("https://fonts.gstatic.com/s/noto.woff2"), "cors", ORIGIN), "font");
  assert.equal(route(new URL("https://example.com/x.js"), "no-cors", ORIGIN), "network");
});

test("isMapPage: the map and its characters, not the credits or the study page", () => {
  const { isMapPage } = loadWorker();
  assert.equal(isMapPage("/unicode"), true);
  assert.equal(isMapPage("/unicode/U+0995"), true);
  assert.equal(isMapPage("/unicode/credits"), false);
  assert.equal(isMapPage("/unicode/rsindex"), false);
  assert.equal(isMapPage("/unicode/inspect"), false);
  assert.equal(isMapPage("/unicode/cjk/index.json"), false);
  assert.equal(isMapPage("/entry/sara"), false);
});

test("savedPage finds a page itself, the study page without its query, or another map page", async () => {
  const { savedPage } = loadWorker();
  const cache = new FakeCache([
    [`${ORIGIN}/entry/sara`, "sara"],
    [`${ORIGIN}/unicode/U+0995`, "map at ka"],
    [`${ORIGIN}/lipi/han?radical=72`, "study"],
  ]);
  const text = async (pathname: string) => (await savedPage(cache, new Request(at(pathname))))?.text();
  assert.equal(await text("/entry/sara"), "sara");
  assert.equal(await text("/entry/other"), undefined);
  assert.equal(await text("/lipi/han?list=hsk&tier=1"), "study");
  assert.equal(await text("/unicode/U+4E00"), "map at ka");
  assert.equal(await text("/unicode?text=%E0%A6%95"), "map at ka");
  assert.equal(await text("/unicode/credits"), undefined);
});
