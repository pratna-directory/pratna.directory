import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cellText,
  characterName,
  encodings,
  formatCodePoint,
  gridRange,
  hangulSyllableName,
  isNoncharacter,
  parseCodePoint,
  planeOf,
  recordIn,
  utf16,
  utf8,
} from "./codepoint.ts";

test("code points are read from the usual ways of writing them", () => {
  for (const input of ["U+0995", "u+995", "0x995", "0995", "\\u0995", "&#x995;", "&#2453;", "#2453", "ক"]) {
    assert.equal(parseCodePoint(input), 0x995, input);
  }
  assert.equal(parseCodePoint("\\u{1F600}"), 0x1f600);
  assert.equal(parseCodePoint("1F600"), 0x1f600);
  assert.equal(parseCodePoint("😀"), 0x1f600);
  assert.equal(parseCodePoint("7"), 0x37);
  assert.equal(parseCodePoint("U+110000"), null);
  assert.equal(parseCodePoint("hello"), null);
  assert.equal(parseCodePoint(""), null);
});

test("code points are written with at least four hex digits", () => {
  assert.equal(formatCodePoint(0x41), "U+0041");
  assert.equal(formatCodePoint(0x1f600), "U+1F600");
});

test("encodings match the standard ones", () => {
  assert.deepEqual(utf8(0x41), ["41"]);
  assert.deepEqual(utf8(0x995), ["E0", "A6", "95"]);
  assert.deepEqual(utf8(0x1f600), ["F0", "9F", "98", "80"]);
  assert.deepEqual(utf16(0x1f600), ["D83D", "DE00"]);
  const ka = encodings(0x995);
  assert.equal(ka.javascript, "\\u0995");
  assert.equal(ka.python, "\\u0995");
  assert.equal(ka.url, "%E0%A6%95");
  assert.equal(encodings(0xa9, "copy").htmlEntity, "&copy;");
  assert.equal(encodings(0x1f600).javascript, "\\u{1F600}");
  assert.equal(encodings(0x1f600).python, "\\U0001F600");
});

test("Hangul syllables are named by rule", () => {
  assert.equal(hangulSyllableName(0xac00), "HANGUL SYLLABLE GA");
  assert.equal(hangulSyllableName(0xd7a3), "HANGUL SYLLABLE HIH");
  assert.equal(hangulSyllableName(0xd55c), "HANGUL SYLLABLE HAN");
});

test("a name comes from the record, or from its range's rule", () => {
  const ranges = [
    { start: 0x4e00, end: 0x9fff, prefix: "CJK UNIFIED IDEOGRAPH-" },
    { start: 0xac00, end: 0xd7a3, hangul: true },
  ];
  assert.equal(characterName(0x41, { n: "LATIN CAPITAL LETTER A" }, ranges), "LATIN CAPITAL LETTER A");
  assert.equal(characterName(0x4e2d, {}, ranges), "CJK UNIFIED IDEOGRAPH-4E2D");
  assert.equal(characterName(0xd55c, {}, ranges), "HANGUL SYLLABLE HAN");
  assert.equal(characterName(0x0378, undefined, ranges), "");
});

test("planes, noncharacters and grid pages", () => {
  assert.deepEqual(planeOf(0x1f600), { id: 1, name: "Supplementary Multilingual Plane" });
  assert.equal(isNoncharacter(0xfffe), true);
  assert.equal(isNoncharacter(0x1ffff), true);
  assert.equal(isNoncharacter(0xfdd5), true);
  assert.equal(isNoncharacter(0x995), false);
  assert.equal(gridRange(0x980, 0x9ff).length, 128);
  assert.equal(gridRange(0x4e00, 0x9fff).length, 256);
});

test("a record merges its page's shared values with its own", () => {
  const page = { page: 9, defaults: { s: "Beng", a: "1.1" }, chars: { "149": { n: "BENGALI LETTER KA", g: "Lo" } } };
  assert.deepEqual(recordIn(page, 0x995), { s: "Beng", a: "1.1", n: "BENGALI LETTER KA", g: "Lo" });
  assert.equal(recordIn(page, 0x996), undefined);
});

test("controls and marks get stand-ins in the grid", () => {
  assert.deepEqual(cellText(0, { g: "Cc", al: [["NULL", "control"], ["NUL", "abbreviation"]] }), { text: "NUL", stand_in: true });
  assert.deepEqual(cellText(0x20, { g: "Zs" }), { text: "SP", stand_in: true });
  assert.deepEqual(cellText(0x9bf, { g: "Mc" }), { text: "◌ি", stand_in: false });
  assert.deepEqual(cellText(0x995, { g: "Lo" }), { text: "ক", stand_in: false });
});
