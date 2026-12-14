import assert from "node:assert/strict";
import { test } from "node:test";
import { graphemesOf, isInvisible, textStats } from "./inspect.ts";

test("graphemesOf keeps a letter with its signs, and a conjunct, together", () => {
  const { graphemes } = graphemesOf("অনু॑-");
  assert.deepEqual(
    graphemes.map((grapheme) => grapheme.text),
    ["অ", "নু॑", "-"]
  );
  assert.deepEqual(graphemes[1].cps, [0x9a8, 0x9c1, 0x951]);
  assert.equal(graphemesOf("প্রত্ন").graphemes.length, 2);
  assert.deepEqual(graphemesOf("👩‍💻").graphemes[0].cps, [0x1f469, 0x200d, 0x1f4bb]);
});

test("graphemesOf stops before a grapheme that would pass the limit", () => {
  const { graphemes, truncated } = graphemesOf("অনুপা", 3);
  assert.deepEqual(
    graphemes.map((grapheme) => grapheme.text),
    ["অ", "নু"]
  );
  assert.equal(truncated, true);
  assert.equal(graphemesOf("অনুপা").truncated, false);
});

test("textStats counts code points, graphemes and bytes, and spots text not in NFC", () => {
  assert.deepEqual(textStats("সারা"), { codePoints: 4, graphemes: 2, utf8Bytes: 12, utf16Units: 4, nfc: true });
  assert.equal(textStats("𓂋").utf16Units, 2);
  assert.equal(textStats("ś").nfc, false);
  assert.equal(textStats("ś").nfc, true);
});

test("isInvisible: controls, joiners, spaces and selectors, not letters or ordinary marks", () => {
  assert.equal(isInvisible(0x200d, "Cf"), true);
  assert.equal(isInvisible(0x200c, "Cf"), true);
  assert.equal(isInvisible(0x00a0, "Zs"), true);
  assert.equal(isInvisible(0xfe0f, "Mn"), true);
  assert.equal(isInvisible(0x034f, "Mn"), true);
  assert.equal(isInvisible(0x995, "Lo"), false);
  assert.equal(isInvisible(0x9c1, "Mn"), false);
});
