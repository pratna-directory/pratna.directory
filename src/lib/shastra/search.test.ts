import assert from "node:assert/strict";
import { test } from "node:test";
import { bengaliToDeva, foldIndic, foldPlain, foldQuery } from "./fold.ts";
import { ALL_CODES, codeOfWork, parseQuery } from "./search-codes.ts";
import { markHits } from "./search-snippet.ts";

test("plain folding drops marks, case and punctuation", () => {
  assert.equal(foldPlain("In the Beginning,"), " in the beginning ");
  assert.equal(foldPlain("Ἐν ἀρχῇ"), " εν αρχη ");
  assert.equal(foldPlain("בְּרֵאשִׁית"), " בראשית ");
});

test("plain folding keeps the Brahmic scripts' vowel signs and viramas", () => {
  // Without them প্রত্ন and প্রতিনিয়ত both came to পরতন..., and a search for one found the other.
  assert.equal(foldPlain("প্রত্ন"), " প্রত্ন ");
  assert.equal(foldPlain("প্রতিনিয়ত").includes(foldPlain("প্রত্ন").trim()), false);
  assert.equal(foldPlain("Ich lese क्ष॑"), " ich lese क्ष ");
  // A joiner, which only picks a conjunct's form, doesn't split the word.
  assert.equal(foldPlain("র‍্যাব"), " র্যাব ");
});

test("Sanskrit typed in any script folds to the same text", () => {
  const deva = foldIndic("धर्मक्षेत्रे");
  assert.equal(foldQuery("ধর্মক্ষেত্রে").indic, deva.trim());
  assert.equal(foldQuery("dharmakṣetre").indic, deva.trim());
  assert.equal(foldQuery("dharmakSetre").indic.length > 0, true);
  // v and b are one, as Bengali writes them alike.
  assert.equal(foldQuery("veda").indic, foldQuery("বেদ").indic);
});

test("Bengali script goes to Devanagari letter for letter", () => {
  assert.equal(bengaliToDeva("অগ্নিমীলে"), "अग्निमीले");
  assert.equal(bengaliToDeva("ৱেদ"), "वेद");
});

test("a query is read into words, phrases and codes", () => {
  const parsed = parseQuery('agni "in the beginning" -fire /rv /en /word /nope');
  assert.deepEqual(parsed.terms, [
    { text: "agni", negate: false },
    { text: "in the beginning", negate: false },
    { text: "fire", negate: true },
  ]);
  assert.deepEqual(parsed.works, ["rigveda"]);
  assert.deepEqual(parsed.langs, ["en"]);
  assert.equal(parsed.word, true);
  assert.deepEqual(parsed.unknown, ["/nope"]);
});

test("groups, parts and sections narrow to their books", () => {
  assert.deepEqual(parseQuery("x /syv").works, ["yajurveda-madhyandina", "yajurveda-kanva"]);
  const gita = parseQuery("x /gita");
  assert.deepEqual(gita.works, ["mahabharata"]);
  assert.deepEqual(gita.parts, [{ slug: "mahabharata", within: "gita", khila: undefined }]);
  const genesis = parseQuery("x /Tanakh.Gen /orig");
  assert.deepEqual(genesis.parts, [{ slug: "tanakh", section: "gen" }]);
  assert.equal(genesis.kind, "original");
  assert.equal(parseQuery("x").works, null);
});

test("every code is distinct, and books have theirs", () => {
  const codes = ALL_CODES.map((each) => each.code);
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(codeOfWork("mahabharata"), "mbh");
  assert.equal(codeOfWork("nothing"), undefined);
});

test("an excerpt marks a phrase only where its words run in order", () => {
  const words = ["in", "contrast", "to", "others", "in", "the", "beginning", "god"];
  assert.deepEqual(markHits(words, [["in", "the", "beginning"]]), [false, false, false, false, true, true, true, false]);
  // Punctuation-only words are passed over, inside a phrase too.
  assert.deepEqual(markHits(["a", "", "b"], [["a", "b"]]), [true, false, true]);
  assert.deepEqual(markHits(["agnimile", "purohitam"], [["agni"]]), [true, false]);
});
