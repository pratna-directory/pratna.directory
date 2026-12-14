import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CONSONANTS, SIGNS, VOWELS } from "./bengali-key.ts";

// Language codes and abbreviations in entries are checked in src/lib/data/checks.ts.

describe("the pronunciation key", () => {
  const rows = [...VOWELS, ...CONSONANTS, ...SIGNS];
  test("no letter is listed twice", () => {
    assert.equal(new Set(rows.map((row) => row.letter)).size, rows.length);
  });
  test("every example word contains its letter", () => {
    for (const row of rows) assert.ok(row.word.normalize("NFD").includes(row.letter.normalize("NFD")), row.word);
  });
});
