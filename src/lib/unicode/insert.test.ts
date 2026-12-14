import assert from "node:assert/strict";
import { test } from "node:test";
import { insertText, remember } from "./insert.ts";

test("insertText puts text at the cursor, or over the selection", () => {
  assert.deepEqual(insertText("अग्नि", 1, 1, "॑"), { value: "अ॑ग्नि", caret: 2 });
  assert.deepEqual(insertText("abc", 1, 2, "ḥ"), { value: "aḥc", caret: 2 });
  assert.deepEqual(insertText("abc", null, null, "√"), { value: "abc√", caret: 4 });
  assert.deepEqual(insertText("abc", 9, 9, "x"), { value: "abcx", caret: 4 });
  assert.deepEqual(insertText("", 0, 0, "𓂋"), { value: "𓂋", caret: 2 });
});

test("remember keeps the latest first, without repeats", () => {
  assert.deepEqual(remember([1, 2, 3], 2), [2, 1, 3]);
  assert.deepEqual(remember([1, 2, 3], 4, 3), [4, 1, 2]);
});
