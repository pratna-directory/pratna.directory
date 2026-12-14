import assert from "node:assert/strict";
import { test } from "node:test";
import { CALLIGRAPHY_FONTS } from "./fonts.ts";
import { FONT_IDS, infoOf, shapeText, stripTashkeel, visualRuns } from "./shape.ts";

// The Apple (AAT) tests run where such a font is set up (src/lib/calligraphy/fonts.ts).
const NO_AAT = !CALLIGRAPHY_FONTS.some((font) => font.aat) && "no AAT font set up";

const BISMILLAH = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";

test("every font shapes a line into outlines", async () => {
  for (const fontId of FONT_IDS) {
    const { svg, glyphs, width } = await shapeText({ text: "السلام عليكم", fontId });
    assert.ok(glyphs[0].length > 0, fontId);
    assert.ok(width > 0, fontId);
    assert.ok((svg.match(/<path /g) ?? []).length >= 5, `${fontId}: outlines`);
  }
});

test("letters are joined: a word has fewer glyphs than it has letters only through ligatures, and forms differ by position", async () => {
  // ب alone and ب in the middle of a word are different glyphs.
  const alone = await shapeText({ text: "ب", fontId: "noto-kufi-arabic" });
  const joined = await shapeText({ text: "ببب", fontId: "noto-kufi-arabic" });
  // Noto Kufi draws the dots as glyphs of their own, so compare the word with three isolated ب.
  assert.notDeepEqual(joined.glyphs[0], [...alone.glyphs[0], ...alone.glyphs[0], ...alone.glyphs[0]]);
});

test("a feature can be turned off", async () => {
  const on = await shapeText({ text: "ببب", fontId: "noto-kufi-arabic" });
  const off = await shapeText({ text: "ببب", fontId: "noto-kufi-arabic", features: ["init=0", "medi=0", "fina=0"] });
  assert.notDeepEqual(on.glyphs, off.glyphs);
});

test("tashkeel can be stripped", async () => {
  assert.equal(stripTashkeel(BISMILLAH), "بسم الله الرحمن الرحيم");
  const withMarks = await shapeText({ text: BISMILLAH, fontId: "noto-kufi-arabic" });
  const without = await shapeText({ text: BISMILLAH, fontId: "noto-kufi-arabic", tashkeel: false });
  assert.ok(withMarks.glyphs[0].length > without.glyphs[0].length);
});

test("lines stack and the document grows", async () => {
  const one = await shapeText({ text: "بسم", fontId: "noto-kufi-arabic" });
  const two = await shapeText({ text: "بسم\nبسم", fontId: "noto-kufi-arabic" });
  assert.equal(two.glyphs.length, 2);
  assert.ok(two.height > one.height);
});

test("features of a font", async () => {
  const info = await infoOf("noto-kufi-arabic");
  assert.equal(info.kind, "ot");
  assert.ok(info.features.length > 0);
});

test("the Apple fonts are shaped by the AAT engine", { skip: NO_AAT }, async () => {
  const info = await infoOf("thuluth");
  assert.equal(info.kind, "aat");
  assert.ok(info.features.some((feature) => feature.name === "Ligatures"));
  // ب repeated: the first, middle and last take different forms, which HarfBuzz alone leaves as the one isolated glyph.
  const word = await shapeText({ text: "ببب", fontId: "thuluth" });
  assert.equal(new Set(word.glyphs[0]).size, 3);
  assert.deepEqual(word.glyphs[0], [1298, 1925, 1995]);
  const alone = await shapeText({ text: "ب", fontId: "thuluth" });
  assert.deepEqual(alone.glyphs[0], [1203]);
});

test("an AAT feature changes the glyphs", { skip: NO_AAT }, async () => {
  const plain = await shapeText({ text: "ببب", fontId: "thuluth" });
  // Character Alternatives (1200), setting 1.
  const alternate = await shapeText({ text: "ببب", fontId: "thuluth", aat: [[1200, 1]] });
  assert.notDeepEqual(plain.glyphs, alternate.glyphs);
});

test("an unknown font is refused", async () => {
  await assert.rejects(() => shapeText({ text: "ب", fontId: "nope" }));
});

test("the single-file Kufi and Thuluth fonts all draw", async () => {
  for (const fontId of ["noto-kufi-arabic", "reem-kufi", "layla-thuluth"]) {
    const { svg, glyphs, width, height } = await shapeText({ text: "محمد رسول الله", fontId });
    assert.ok(glyphs[0].length >= 5, `${fontId} shaped`);
    assert.ok(width > 50 && height > 20, `${fontId} has size`);
    assert.ok((svg.match(/<path/g) ?? []).length >= 5, `${fontId} drew outlines`);
    assert.ok(!svg.includes("NaN"), `${fontId} has no NaN`);
  }
});

test("Layla Thuluth starts with its broken ligatures off, and a choice of features is taken as given", async () => {
  const start = await shapeText({ text: "الله", fontId: "layla-thuluth" });
  assert.equal(start.glyphs[0].length, 4);
  // Asking for no changes means exactly that: the font's own ligature, which draws nothing.
  const asked = await shapeText({ text: "الله", fontId: "layla-thuluth", features: [] });
  assert.equal(asked.glyphs[0].length, 2);
});

test("numbers and Latin read left to right inside Arabic, the Arabic right to left", () => {
  assert.deepEqual(visualRuns("الله 786"), [{ text: "786", rtl: false }, { text: "الله ", rtl: true }]);
  assert.deepEqual(visualRuns("سنة 2026 م"), [{ text: " م", rtl: true }, { text: "2026", rtl: false }, { text: "سنة ", rtl: true }]);
  assert.deepEqual(visualRuns("بسم"), [{ text: "بسم", rtl: true }]);
  assert.deepEqual(visualRuns("abc def"), [{ text: "abc def", rtl: false }]);
  assert.deepEqual(visualRuns("١٢٣"), [{ text: "١٢٣", rtl: false }]);
  assert.deepEqual(visualRuns("1.5 و 2,5"), [{ text: "2,5", rtl: false }, { text: " و ", rtl: true }, { text: "1.5", rtl: false }]);
  assert.deepEqual(visualRuns(""), []);
});

test("a number is drawn in reading order, in an OpenType font and an Apple one where there is one", async () => {
  for (const fontId of ["noto-kufi-arabic", ...(NO_AAT ? [] : ["thuluth"])]) {
    const one = async (text: string) => (await shapeText({ text, fontId })).glyphs[0];
    const digits = [...(await one("7")), ...(await one("8")), ...(await one("6"))];
    assert.deepEqual(await one("786"), digits, `${fontId}: 786`);
    const word = await one("الله");
    const space = await one(" ");
    // The number sits left of the Arabic that comes before it in reading.
    const mixed = await one("الله 786");
    assert.deepEqual(mixed.slice(0, 3), digits, `${fontId}: the digits come first on the page`);
    assert.deepEqual(mixed.slice(-word.length), word, `${fontId}: the Arabic ends the line on the right`);
    assert.ok(space.length === 1);
    assert.deepEqual(await one("abc"), [...(await one("a")), ...(await one("b")), ...(await one("c"))]);
  }
});
