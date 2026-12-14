/** Checks on the built data in public/unicode: what the pages look up has to be there. Run `npm run unicode` to rebuild it. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { CjkIndex, RadicalGroups } from "./cjk.ts";
import { blockOf, characterName, recordIn } from "./codepoint.ts";
import type { UnicodeMeta, UnicodePage } from "./types.ts";

const ROOT = path.join(process.cwd(), "public", "unicode");
const read = <T,>(...parts: string[]): T => JSON.parse(fs.readFileSync(path.join(ROOT, ...parts), "utf8"));
const hex4 = (page: number) => page.toString(16).toUpperCase().padStart(4, "0");
// public/unicode is built by `npm run unicode` and isn't in this repository; without it these skip.
const NO_DATA = !fs.existsSync(path.join(ROOT, "meta.json")) && "needs public/unicode (npm run unicode)";
const meta = (NO_DATA ? {} : read<UnicodeMeta>("meta.json")) as UnicodeMeta;
const index = (NO_DATA ? {} : read<CjkIndex>("cjk", "index.json")) as CjkIndex;

test("every page meta.json lists has its file, and no file is unlisted", { skip: NO_DATA }, () => {
  const files = fs.readdirSync(path.join(ROOT, "pages")).sort();
  assert.deepEqual(files, meta.pages.map((page) => `${hex4(page)}.json`).sort());
});

test("blocks are in order, don't overlap, and are found by code point", { skip: NO_DATA }, () => {
  for (let each = 1; each < meta.blocks.length; each += 1) assert.ok(meta.blocks[each].start > meta.blocks[each - 1].end, meta.blocks[each].name);
  assert.equal(blockOf(0x995, meta)?.name, "Bengali");
  assert.equal(blockOf(0x4e00, meta)?.name, "CJK Unified Ideographs");
  assert.equal(blockOf(0x13000, meta)?.name, "Egyptian Hieroglyphs");
});

test("characters the dictionary's entries use are named as Unicode names them", { skip: NO_DATA }, () => {
  const name = (cp: number) => characterName(cp, recordIn(read<UnicodePage>("pages", `${hex4(cp >> 8)}.json`), cp), meta.namedRanges);
  assert.equal(name(0x995), "BENGALI LETTER KA");
  assert.equal(name(0x9be), "BENGALI VOWEL SIGN AA");
  assert.equal(name(0x951), "DEVANAGARI STRESS SIGN UDATTA");
  assert.equal(name(0x5d0), "HEBREW LETTER ALEF");
  assert.equal(name(0x633), "ARABIC LETTER SEEN");
  assert.equal(name(0x4e00), "CJK UNIFIED IDEOGRAPH-4E00");
  assert.equal(name(0xac00), "HANGUL SYLLABLE GA");
  assert.equal(name(0x12000), "CUNEIFORM SIGN A");
});

test("the CJK index has the 214 radicals, each with its file of characters", { skip: NO_DATA }, () => {
  assert.equal(index.radicals.length, 214);
  index.radicals.forEach((radical, position) => assert.equal(radical.num, position + 1));
  for (const radical of [1, 72, 85, 214]) {
    const groups = read<RadicalGroups>("cjk", "radicals", `${radical}.json`);
    const total = groups.reduce((sum, group) => sum + group.cps.length, 0);
    assert.equal(total, index.radicals[radical - 1].total, `radical ${radical}`);
  }
  assert.equal(fs.readdirSync(path.join(ROOT, "cjk", "radicals")).length, 214);
});

test("every character a list teaches has its learner record, and every tier its word list", { skip: NO_DATA }, () => {
  const pages = new Map<number, Record<string, unknown>>();
  const recordOf = (cp: number) => {
    const page = cp >> 8;
    if (!pages.has(page)) pages.set(page, index.charPages.includes(page) ? read("cjk", "chars", `${hex4(page)}.json`) : {});
    return pages.get(page)![cp];
  };
  for (const [schema, tiers] of Object.entries(index.schemas)) {
    tiers.forEach((tier, position) => {
      for (const cp of tier.cps) assert.ok(recordOf(cp), `${schema} ${tier.tier} U+${cp.toString(16)}`);
      const words = read<unknown[]>("cjk", "vocab", `${schema}-${position}.json`);
      assert.equal(words.length, tier.words, `${schema} ${tier.tier}`);
    });
  }
});

test("every stroke page the index lists has its file", { skip: NO_DATA }, () => {
  for (const page of index.strokePages) assert.ok(fs.existsSync(path.join(ROOT, "cjk", "strokes", `${hex4(page)}.json`)), hex4(page));
  const strokes = read<Record<string, { s: string[]; m: number[][][] }>>("cjk", "strokes", "004E.json");
  // 一 has one stroke, with its centre line.
  assert.equal(strokes[0x4e00].s.length, 1);
  assert.equal(strokes[0x4e00].m.length, 1);
});
