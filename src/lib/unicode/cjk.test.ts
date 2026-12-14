import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ankiDeck,
  ankiTag,
  filterWords,
  isAtomic,
  joyoLabel,
  levelBadges,
  parseIds,
  radicalOf,
  readStudyParams,
  studyHref,
  tierLabel,
  tokenizeIds,
  zipfBand,
} from "./cjk.ts";

test("radicalOf reads Unihan's radical-stroke values", () => {
  assert.deepEqual(radicalOf("72.0"), { radical: 72, simplified: false, residual: 0 });
  assert.deepEqual(radicalOf("120'.3"), { radical: 120, simplified: true, residual: 3 });
  assert.deepEqual(radicalOf("85.5 61.6"), { radical: 85, simplified: false, residual: 5 });
  assert.deepEqual(radicalOf("213''.0"), { radical: 213, simplified: true, residual: 0 });
  assert.deepEqual(radicalOf("1.-1"), { radical: 1, simplified: false, residual: -1 });
  assert.equal(radicalOf(undefined), null);
  assert.equal(radicalOf("215.1"), null);
  assert.equal(radicalOf("abc"), null);
});

test("tokenizeIds keeps unencoded components and characters beyond the BMP whole", () => {
  assert.deepEqual(tokenizeIds("⿱⿰{27}{27}一"), ["⿱", "⿰", "{27}", "{27}", "一"]);
  assert.deepEqual(tokenizeIds("⿱𰃮子"), ["⿱", "𰃮", "子"]);
});

test("parseIds builds the tree, with three parts for the ternary operators", () => {
  assert.deepEqual(parseIds("⿰亻木"), {
    kind: "op",
    op: "⿰",
    parts: [
      { kind: "char", char: "亻" },
      { kind: "char", char: "木" },
    ],
  });
  const ternary = parseIds("⿲彳山夊");
  assert.equal(ternary?.kind, "op");
  assert.equal(ternary?.kind === "op" && ternary.parts.length, 3);
  const nested = parseIds("⿱⿰{27}{27}一");
  assert.equal(nested?.kind === "op" && nested.parts[0].kind, "op");
  assert.deepEqual(nested?.kind === "op" && nested.parts[0].kind === "op" && nested.parts[0].parts[0], { kind: "unencoded", label: "{27}" });
  assert.deepEqual(parseIds("〾⿻一乚"), {
    kind: "op",
    op: "〾",
    parts: [{ kind: "op", op: "⿻", parts: [{ kind: "char", char: "一" }, { kind: "char", char: "乚" }] }],
  });
});

test("parseIds gives up on a description that doesn't read as a tree", () => {
  assert.equal(parseIds("⿰亻"), null);
  assert.equal(parseIds("⿰亻木木"), null);
  assert.equal(parseIds(""), null);
});

test("isAtomic: a character described as itself", () => {
  assert.equal(isAtomic("一", "一"), true);
  assert.equal(isAtomic("一", undefined), true);
  assert.equal(isAtomic("林", "⿰木木"), false);
});

test("zipfBand puts the boundary in the band above", () => {
  assert.equal(zipfBand(6.97), 0);
  assert.equal(zipfBand(5.5), 0);
  assert.equal(zipfBand(5.49), 1);
  assert.equal(zipfBand(4.5), 1);
  assert.equal(zipfBand(3.5), 2);
  assert.equal(zipfBand(1.2), 3);
});

test("joyoLabel and tierLabel name the grades", () => {
  assert.equal(joyoLabel(3).en, "Jōyō, grade 3");
  assert.equal(joyoLabel(8).en, "Jōyō, secondary school");
  assert.equal(joyoLabel(9).en, "Jinmeiyō (name kanji)");
  assert.equal(tierLabel("hsk", "7-9").en, "Band 7-9");
  assert.equal(tierLabel("joyo", "Grade 2").bn, "গ্রেড 2");
  assert.equal(tierLabel("joyo", "Secondary").bn, "সেকেন্ডারি");
  assert.equal(tierLabel("zipf", "Core (> 5.5)").bn, "কোর (> 5.5)");
  assert.equal(tierLabel("jlpt", "N5").en, "N5");
});

test("levelBadges lists each list that teaches the character", () => {
  const badges = levelBadges({ hsk: 1, jlpt: "N5", joyo: 1, zipf: 6.97 });
  assert.deepEqual(
    badges.map((badge) => badge.en),
    ["HSK 1", "Jōyō, grade 1", "JLPT N5", "Zipf 6.97 · Core"]
  );
  assert.deepEqual(levelBadges({}), []);
});

test("filterWords matches spelling, reading and meaning without tone marks", () => {
  const words = [
    { w: "学生", r: "がくせい", m: "student" },
    { w: "同学", p: "tóng xué", m: "fellow student" },
    { w: "大学", p: "Dà xué", m: "university" },
  ];
  assert.equal(filterWords(words, "").length, 3);
  assert.deepEqual(filterWords(words, "tong").map((word) => word.w), ["同学"]);
  assert.deepEqual(filterWords(words, "STUDENT").map((word) => word.w), ["学生", "同学"]);
  assert.deepEqual(filterWords(words, "がく").map((word) => word.w), ["学生"]);
});

test("ankiTag and ankiDeck write a file Anki imports", () => {
  assert.equal(ankiTag("joyo", "Grade 3"), "joyo_grade_3");
  assert.equal(ankiTag("zipf", "Core (> 5.5)"), "zipf_core_5_5");
  const deck = ankiDeck(
    "hsk",
    "1",
    [
      { cp: 0x5b66, record: { pinyin: "xué", definition: "to learn;\tto study", ids: "⿱𰃮子", hsk: 1 } },
      { cp: 0x4e00, record: { pinyin: "yī", definition: "one", ids: "一", hsk: 1 } },
      { cp: 0x4e01, record: undefined },
    ],
    [
      { w: "同学", p: "tóng xué", m: "classmate", lvl: "HSK 1" },
      { w: "同学", p: "tóng xué", m: "classmate", lvl: "HSK 1" },
    ]
  );
  const lines = deck.trimEnd().split("\n");
  assert.deepEqual(lines.slice(0, 4), ["#separator:tab", "#html:true", "#tags column:5", "Expression\tReading\tDefinition\tDetails\tTags"]);
  assert.equal(lines[4], "学\txué\tto learn; to study\tIDS ⿱𰃮子; HSK 1\thsk_1");
  assert.equal(lines[5], "一\tyī\tone\tHSK 1\thsk_1");
  assert.equal(lines[6], "同学\ttóng xué\tclassmate\tWord, HSK 1\thsk_1 word");
  assert.equal(lines.length, 7);
  for (const line of lines.slice(3)) assert.equal(line.split("\t").length, 5);
});

test("ankiDeck reads Japanese lists with on and kun readings", () => {
  const deck = ankiDeck("jlpt", "N5", [{ cp: 0x65e5, record: { pinyin: "rì", definition: "sun", kanji: { on: "にち", kun: "ひ", m: "Day, Sun" } } }], []);
  assert.equal(deck.trimEnd().split("\n")[4], "日\tにち / ひ\tDay, Sun\t\tjlpt_n5");
});

test("studyHref and readStudyParams agree", () => {
  assert.equal(studyHref({ radical: 72 }, 0x65e5), "/lipi/han?radical=72&cp=U%2B65E5");
  const href = studyHref({ schema: "zipf", tier: "Core (> 5.5)" }, 0x4e00, "deck");
  assert.deepEqual(readStudyParams(href.split("?")[1]), { target: { schema: "zipf", tier: "Core (> 5.5)" }, cp: 0x4e00, view: "deck" });
  assert.deepEqual(readStudyParams("radical=72&cp=U+65E5"), { target: { radical: 72 }, cp: 0x65e5, view: "grid" });
  assert.deepEqual(readStudyParams("radical=999&list=nope&cp=zz&view=odd"), { target: null, cp: null, view: "grid" });
});
