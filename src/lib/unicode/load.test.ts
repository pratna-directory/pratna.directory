import assert from "node:assert/strict";
import { test } from "node:test";
import type { CjkIndex } from "./cjk.ts";
import { loadCjkRecord, loadCjkRecords, loadMeta, loadPage, loadStrokes } from "./load.ts";
import type { UnicodeMeta } from "./types.ts";

/** Answers fetches from a table of files, counting each request; anything else is a 404. */
function fakeFetch(files: Record<string, unknown>, failures = new Set<string>()) {
  const requests: string[] = [];
  globalThis.fetch = (async (url: string) => {
    requests.push(url);
    if (failures.has(url)) {
      failures.delete(url);
      throw new TypeError("offline");
    }
    if (!(url in files)) return new Response("", { status: 404 });
    return new Response(JSON.stringify(files[url]), { status: 200 });
  }) as typeof fetch;
  return requests;
}

const meta = { pages: [0x09] } as unknown as UnicodeMeta;
const index = { charPages: [0x4e], strokePages: [0x4e], radicals: [], schemas: {} } as unknown as CjkIndex;

test("loadPage skips pages with nothing assigned, and fetches each page once", async () => {
  const requests = fakeFetch({ "/unicode/pages/0009.json": { page: 9, defaults: {}, chars: { 149: { n: "BENGALI LETTER KA" } } } });
  assert.equal(await loadPage(meta, 0x0378), undefined);
  const page = await loadPage(meta, 0x995);
  assert.equal(page?.chars["149"].n, "BENGALI LETTER KA");
  await loadPage(meta, 0x996);
  assert.deepEqual(requests, ["/unicode/pages/0009.json"]);
});

test("a failed fetch is tried again next time", async () => {
  const url = "/unicode/meta.json";
  const requests = fakeFetch({ [url]: { version: "18.0.0" } }, new Set([url]));
  await assert.rejects(loadMeta());
  assert.equal((await loadMeta()).version, "18.0.0");
  assert.deepEqual(requests, [url, url]);
});

test("learner records and strokes come from their page, and only where the index says there are some", async () => {
  const requests = fakeFetch({
    "/unicode/cjk/chars/004E.json": { 19968: { pinyin: "yī" }, 19969: { pinyin: "dīng" } },
    "/unicode/cjk/strokes/004E.json": { 19968: { s: ["M 0 0 Z"], m: [[[0, 0]]] } },
  });
  assert.equal((await loadCjkRecord(index, 0x4e00))?.pinyin, "yī");
  assert.equal(await loadCjkRecord(index, 0x4e03), undefined);
  assert.equal(await loadCjkRecord(index, 0x5b66), undefined);
  assert.equal((await loadStrokes(index, 0x4e00))?.s.length, 1);
  assert.equal(await loadStrokes(index, 0x5b66), undefined);
  const many = await loadCjkRecords(index, [0x4e00, 0x4e01, 0x5b66]);
  assert.deepEqual([...many.keys()].sort(), [0x4e00, 0x4e01]);
  // Each page once, and none for 学's page, which has no records.
  assert.deepEqual(requests, ["/unicode/cjk/chars/004E.json", "/unicode/cjk/strokes/004E.json"]);
});
