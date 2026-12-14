import assert from "node:assert/strict";
import { test } from "node:test";
import { bijoyToUnicode, isUnicodeBengali, unicodeToBijoy } from "./bijoy.ts";

// The same text, whether ড় ঢ় য় are one character or a letter and a nukta.
const nfc = (text: string) => text.normalize("NFC");

// Words as SutonnyMJ stores them, and in Unicode.
const PAIRS: Array<[string, string]> = [
  ["evsjv", "বাংলা"],
  ["Avwg", "আমি"],
  ["wK", "কি"],
  ["†jvK", "লোক"],
  ["†KŠZyK", "কৌতুক"],
  ["Kg©", "কর্ম"],
  ["Kvh©", "কার্য"],
  ["cÖZœ", "প্রত্ন"],
  ["wmœ»", "স্নিগ্ধ"],
  ["ïwbqvwQ", "শুনিয়াছি"],
  ["evsjv‡`k", "বাংলাদেশ"],
];

test("Bijoy to Unicode", () => {
  for (const [bijoy, unicode] of PAIRS) assert.equal(nfc(bijoyToUnicode(bijoy)), nfc(unicode), bijoy);
});

test("Unicode to Bijoy, and back", () => {
  for (const [, unicode] of PAIRS) assert.equal(nfc(bijoyToUnicode(unicodeToBijoy(unicode))), nfc(unicode), unicode);
  assert.equal(unicodeToBijoy("কর্ম"), "Kg©");
  assert.equal(unicodeToBijoy("লোক"), "†jvK");
  // Conjuncts as their glyphs, not letters joined by a visible হসন্ত.
  assert.equal(unicodeToBijoy("প্রত্ন"), "cÖZœ");
  assert.equal(unicodeToBijoy("স্নিগ্ধ"), "wmœ»");
  assert.equal(unicodeToBijoy("পদ্ম"), "cÙ");
});

test("a র্ typed with its হসন্ত isn't a reph", () => {
  // i& at a word's end stays where it is; © moves before its cluster.
  assert.equal(bijoyToUnicode("Ani&"), "অহর্");
  assert.equal(unicodeToBijoy("অহর্"), "Ani&");
});

test("র্য-ফলা after a conjunct isn't a reph", () => {
  for (const word of ["ট্র্যাডিশনাল", "বৈচিত্র্য", "গ্র্যান্ডমাস্টার"]) {
    assert.ok(!unicodeToBijoy(word).includes("©"), word);
    assert.equal(bijoyToUnicode(unicodeToBijoy(word)), word, word);
  }
});

test("words already in Unicode pass through, and the text says which it is", () => {
  assert.equal(bijoyToUnicode("evsjv বাংলা"), "বাংলা বাংলা");
  assert.ok(isUnicodeBengali("বাংলা"));
  assert.ok(!isUnicodeBengali("evsjv"));
});
