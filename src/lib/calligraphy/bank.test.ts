import assert from "node:assert/strict";
import { test } from "node:test";
import { BANK_GROUPS, bankGroup, hasBank } from "./bank.ts";

test("the bank has the letters' groups, the marks and the ligatures", () => {
  assert.equal(BANK_GROUPS.length, 20);
  assert.equal(BANK_GROUPS.reduce((total, group) => total + group.count, 0), 1017);
  assert.deepEqual(BANK_GROUPS.filter((group) => group.kind !== "letter").map((group) => group.id), ["marks", "ligatures"]);
});

test("a group's glyphs come with outlines and boxes", { skip: !hasBank() && "needs the bank's font" }, async () => {
  const group = await bankGroup("lam");
  assert.ok(group);
  assert.equal(group.glyphs.length, 93);
  const drawn = group.glyphs.filter((glyph) => glyph.d.length > 0);
  assert.ok(drawn.length > 80);
  for (const glyph of drawn) assert.ok(glyph.width > 0 && glyph.height > 0, String(glyph.id));
});

test("an unknown group is undefined", async () => {
  assert.equal(await bankGroup("nope"), undefined);
});
