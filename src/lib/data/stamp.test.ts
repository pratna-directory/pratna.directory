import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { bumpPatch, contentHash, nextStamp } from "./stamp.ts";

// The dictionary's entries (data/registers) aren't in this repository; the tests that read them skip without them.
const NO_DATA = !fs.existsSync(path.join(process.cwd(), "data", "registers")) && "needs data/registers";

const NOW = "2026-11-07T15:00:00Z";
const DATED = { created_at: "2026-11-01T12:00:00Z", updated_at: "2026-11-01T12:00:00Z", version: "1.0.0" };

test("a new entry is dated now", () => {
  assert.deepEqual(nextStamp({ created_at: "", updated_at: "", version: "" }, "h", NOW), {
    created_at: NOW,
    updated_at: NOW,
    version: "1.0.0",
    content_hash: "h",
  });
});

test("an entry dated before stamping existed keeps its dates", () => {
  assert.deepEqual(nextStamp(DATED, "h", NOW), { ...DATED, content_hash: "h" });
});

test("an unchanged entry is left alone", () => {
  assert.equal(nextStamp({ ...DATED, content_hash: "h" }, "h", NOW), null);
});

test("an edit on a later day dates the entry now and raises its version", () => {
  assert.deepEqual(nextStamp({ ...DATED, content_hash: "old" }, "new", NOW), {
    ...DATED,
    updated_at: NOW,
    version: "1.0.1",
    content_hash: "new",
  });
});

test("several edits on one day are one revision", () => {
  const today = { ...DATED, updated_at: "2026-11-07T09:00:00Z", version: "1.0.3", content_hash: "old" };
  assert.equal(nextStamp(today, "new", NOW)?.version, "1.0.3");
  assert.equal(nextStamp(today, "new", NOW)?.updated_at, NOW);
});

test("versions count up from their last number", () => {
  assert.equal(bumpPatch("1.2.9"), "1.2.10");
  assert.equal(bumpPatch(""), "1.0.0");
});

test("layout, key order and blank fields don't count as edits", () => {
  const entry = { slug: "x", editorial: { version: "1.0.0", editorial_notes: "n" }, headword: { a: "1", b: "2" } };
  const same = { headword: { b: "2", a: "1", c: "" }, editorial: { editorial_notes: "n", version: "9.9.9" }, slug: "x" };
  assert.equal(contentHash(entry), contentHash(same));
  assert.notEqual(contentHash(entry), contentHash({ ...entry, slug: "y" }));
});

test("every entry is stamped for its current content", { skip: NO_DATA }, () => {
  const data = path.join(process.cwd(), "data");
  for (const file of fs.readdirSync(path.join(data, "registers"))) {
    const slug = file.replace(/\.json$/, "");
    const entry = JSON.parse(fs.readFileSync(path.join(data, "registers", file), "utf8"));
    const satellites = [
      path.join(data, "satellites", "transliterations", `${slug}.translit.json`),
      path.join(data, "satellites", "translations", `${slug}.trans.json`),
    ]
      .filter((satellite) => fs.existsSync(satellite))
      .map((satellite) => JSON.parse(fs.readFileSync(satellite, "utf8")));
    assert.equal(entry.editorial.content_hash, contentHash(entry, satellites), `${file}: run npm run stamp`);
  }
});
