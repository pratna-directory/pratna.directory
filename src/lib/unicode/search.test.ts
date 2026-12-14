import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSearchIndex, searchCharacters } from "./search.ts";

const index = buildSearchIndex(
  [
    [0x995, "BENGALI LETTER KA"],
    [0x996, "BENGALI LETTER KHA"],
    [0x915, "DEVANAGARI LETTER KA"],
    [0x9cd, "BENGALI SIGN VIRAMA"],
    [0x9cd, "HASANT"],
  ],
  [
    [0x3e63, "zhōng", "a kind of dog", 0],
    [0x4e2d, "zhōng", "central; center, middle", 1],
    [0x5fc3, "xīn", "heart; mind, intelligence; soul", 1],
  ]
);

test("every word of the query has to begin a word of the name", () => {
  assert.deepEqual(searchCharacters("bengali ka", index).map((hit) => hit.cp), [0x995]);
  assert.deepEqual(searchCharacters("beng kh", index).map((hit) => hit.cp), [0x996]);
  assert.deepEqual(searchCharacters("letter ka", index).map((hit) => hit.cp), [0x995, 0x915]);
  assert.deepEqual(searchCharacters("bengali letter ka", index)[0], { cp: 0x995, label: "BENGALI LETTER KA", kind: "name" });
});

test("an alias finds its character, once", () => {
  assert.deepEqual(searchCharacters("hasant", index), [{ cp: 0x9cd, label: "HASANT", kind: "name" }]);
});

test("Han characters are found by toneless reading or by meaning", () => {
  assert.deepEqual(searchCharacters("zhong", index).map((hit) => hit.cp), [0x4e2d, 0x3e63]);
  assert.deepEqual(searchCharacters("heart", index).map((hit) => hit.cp), [0x5fc3]);
});

test("an empty query finds nothing", () => {
  assert.deepEqual(searchCharacters("  ", index), []);
});
