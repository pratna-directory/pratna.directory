import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isBlank, pruneBlanks } from "./prune.ts";

describe("isBlank", () => {
  test("empty values are blank", () => {
    for (const value of ["", "   ", null, undefined, [], [""], {}, { a: "", b: [] }]) {
      assert.equal(isBlank(value), true);
    }
  });
  test("0 and false are values", () => {
    for (const value of [0, false, "x", ["x"], { a: 0 }]) {
      assert.equal(isBlank(value), false);
    }
  });
});

describe("pruneBlanks", () => {
  test("drops list items whose fields are all blank", () => {
    const blank = { text: "", type: "", script: "", note: "" };
    assert.deepEqual(pruneBlanks({ variants: [blank, blank] }), { variants: [] });
  });
  test("drops a list item that lacks the field it exists to show", () => {
    const variants = [
      { text: "", type: "historical" },
      { text: "সারাহ", type: "poetic" },
    ];
    assert.deepEqual(pruneBlanks(variants), [{ text: "সারাহ", type: "poetic" }]);
  });
  test("judges a stage by its form, not by its optional gloss", () => {
    const stages = [
      { stage_order: 1, form: "x", gloss: "" },
      { stage_order: 2, form: "", gloss: "y" },
    ];
    assert.deepEqual(pruneBlanks(stages), [{ stage_order: 1, form: "x", gloss: "" }]);
  });
  test("empties cascade upward through nested lists", () => {
    const families = [{ family_code: "a", languages: [{ lang_iso: "fr", terms: [{ term: "", type: "calque" }] }] }];
    assert.deepEqual(pruneBlanks(families), []);
  });
  test("keeps required keys, and clears strings that are only whitespace", () => {
    assert.deepEqual(pruneBlanks({ summary: { bn: "  ", en: "x" }, count: 0, ok: false }), {
      summary: { bn: "", en: "x" },
      count: 0,
      ok: false,
    });
  });
  test("keeps duplicates, since those aren't blank", () => {
    assert.deepEqual(pruneBlanks(["a", "a"]), ["a", "a"]);
  });
});
