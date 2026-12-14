import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CONCEPTS, conceptsIn } from "./concepts.ts";

describe("conceptsIn", () => {
  test("matches whole words, not parts of words", () => {
    assert.deepEqual(conceptsIn("a fresh start"), []);
    assert.deepEqual(conceptsIn("a bright star"), ["sky"]);
  });
  test("matches plurals and ignores case", () => {
    assert.deepEqual(conceptsIn("Rivers"), ["nature"]);
  });
  test("a name can belong to several themes", () => {
    assert.deepEqual(conceptsIn("solar deity"), ["divine", "sky"]);
  });
});

describe("the themes", () => {
  test("values are unique", () => {
    const values = CONCEPTS.map((concept) => concept.value);
    assert.equal(new Set(values).size, values.length);
  });
  test("no keyword is claimed by two themes", () => {
    const keywords = CONCEPTS.flatMap((concept) => concept.keywords);
    assert.equal(new Set(keywords).size, keywords.length);
  });
});
