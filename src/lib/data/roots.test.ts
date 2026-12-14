import assert from "node:assert/strict";
import { test } from "node:test";
import { rootLetters } from "./roots.ts";

test("a Semitic root splits into its letters, with any * or √ kept apart", () => {
  assert.deepEqual(rootLetters("س-م-ر"), { prefix: "", letters: ["س", "م", "ر"] });
  assert.deepEqual(rootLetters("ج ب ن"), { prefix: "", letters: ["ج", "ب", "ن"] });
  assert.deepEqual(rootLetters("*ś-r-r"), { prefix: "*", letters: ["ś", "r", "r"] });
  assert.deepEqual(rootLetters("√k-t-b-l"), { prefix: "√", letters: ["k", "t", "b", "l"] });
  assert.deepEqual(rootLetters("שׂ-ר-ר"), { prefix: "", letters: ["שׂ", "ר", "ר"] });
});

test("a root in one piece, or a word with hyphens, stays whole", () => {
  assert.equal(rootLetters("গম্"), null);
  assert.equal(rootLetters("√gam"), null);
  assert.equal(rootLetters("*śarrat-"), null);
  assert.equal(rootLetters("ptḥ-ḥtp"), null);
  assert.equal(rootLetters("a-b-c-d-e-f"), null);
});
