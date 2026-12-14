import assert from "node:assert/strict";
import { test } from "node:test";
import { PRATNA_PATHS } from "../../components/brand/marks.ts";
import { bnDigits, entryCard, graphemes, headwordSize, sectionCard, shastraCard, shortPath, siteCard, workCard, type EntryCardData } from "./card.ts";
import { getShaper, type TextSpec } from "./text.ts";

/** A stand-in shaper that records what it was asked to draw, half an em per character wide. */
function recorder() {
  const drawn: TextSpec[] = [];
  const shape = (spec: TextSpec) => {
    drawn.push(spec);
    return { svg: `<g data-text="${spec.text}"/>`, width: spec.text.length * spec.size * 0.5 };
  };
  return { drawn, shape };
}

const ahana: EntryCardData = {
  headword: "অহনা",
  latin: "Ahana",
  ipa: "/ɔ.ɦo.na/",
  facts: ["নামবাচক বিশেষ্য", "স্ত্রীলিঙ্গ"],
  source: { language: "সংস্কৃত", form: "ahanā" },
  path: ["প্রত্ন-ইন্দো-ইউরোপীয়", "প্রত্ন-ইন্দো-ইরানীয়", "বৈদিক সংস্কৃত", "বৈদিক সংস্কৃত", "বৈদিক সংস্কৃত", "ধ্রুপদী সংস্কৃত", "আধুনিক মান্য বাংলা"],
  stats: ["৩ দল", "৭টি ধাপ"],
  confidence: { tier: "probable", label: "সম্ভাব্য", score: 86 },
};

test("the site's card is the glyph and প্রত্ন, with no text", () => {
  const svg = siteCard();
  assert.match(svg, /^<svg[^>]+width="1200" height="630"/);
  assert.equal((svg.match(/<path /g) ?? []).length, 5 + PRATNA_PATHS.length);
  assert.doesNotMatch(svg, /<text/);
});

test("an entry's card draws the name, its sound, kind, origin and counts", () => {
  const { drawn, shape } = recorder();
  const svg = entryCard(ahana, shape);
  const texts = drawn.map((spec) => spec.text);
  assert.ok(texts.includes("অহনা"));
  assert.ok(texts.includes("Ahana"));
  assert.ok(texts.includes("/ɔ.ɦo.na/"));
  assert.ok(texts.includes("নামবাচক বিশেষ্য  ·  স্ত্রীলিঙ্গ  ·  উৎস: সংস্কৃত ahanā"));
  assert.ok(texts.includes("৩ দল   ·   ৭টি ধাপ"));
  assert.ok(texts.includes("সম্ভাব্য ৮৬%"));
  assert.equal(drawn.find((spec) => spec.text === "/ɔ.ɦo.na/")?.font, "ipa");
  assert.doesNotMatch(svg, /<text/);
});

test("a line too wide for the column is drawn again, smaller", () => {
  const { drawn, shape } = recorder();
  entryCard({ ...ahana, facts: ["বিশেষ্য ".repeat(20).trim()] }, shape);
  const sizes = drawn.filter((spec) => spec.text.startsWith("বিশেষ্য বিশেষ্য")).map((spec) => spec.size);
  assert.equal(sizes.length, 2);
  assert.ok(sizes[1] < sizes[0]);
});

test("shortPath merges repeats, then leaves out as few middle languages as it must", () => {
  const all = ["A", "B", "B", "C", "D", "E"];
  assert.deepEqual(shortPath(all, () => true), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(shortPath(all, (items) => items.length <= 4), ["A", "B", "…", "E"]);
  assert.deepEqual(shortPath(all, () => false), ["A", "…", "E"]);
});

test("headwordSize shrinks for long names, counting a conjunct as one letter", () => {
  assert.equal(graphemes("প্রত্ন"), 2);
  assert.equal(graphemes("অহনা"), 3);
  assert.equal(headwordSize("অহনা"), 168);
  assert.ok(headwordSize("পতাহহোতেপপতাহহোতেপ") < headwordSize("পতাহহোতেপ"));
  assert.equal(bnDigits("86%"), "৮৬%");
});

test("HarfBuzz shapes Bengali: a conjunct is fewer glyphs than its letters, and nothing is left as text", async () => {
  const shape = await getShaper();
  const conjunct = shape({ text: "প্র", x: 0, y: 0, size: 100, color: "#000" });
  assert.ok((conjunct.svg.match(/<path /g) ?? []).length < 3);
  const word = shape({ text: "বিশেষ্য", x: 0, y: 0, size: 100, color: "#000" });
  assert.ok(word.width > 0);
  assert.doesNotMatch(word.svg, /<text/);
  // IPA symbols Tiro Bangla lacks come from the IPA font, so none is left blank.
  const ipa = shape({ text: "/ɔ.ɦo.na/", x: 0, y: 0, size: 100, color: "#000", font: "ipa" });
  assert.equal((ipa.svg.match(/<path /g) ?? []).length, [..."/ɔ.ɦo.na/"].length);
  const right = shape({ text: "অহনা", x: 500, y: 0, size: 100, color: "#000", anchor: "end" });
  assert.match(right.svg, new RegExp(`translate\\(${Number((500 - right.width).toFixed(2))} 0\\)`));
});

test("প্রত্নশাস্ত্র's card is the glyph and its logotype, with no text", () => {
  const svg = shastraCard();
  assert.match(svg, /^<svg[^>]+width="1200" height="630"/);
  assert.doesNotMatch(svg, /<text/);
  // The logotype's four glyphs, each set at its own place.
  assert.equal((svg.match(/<path transform="translate\(/g) ?? []).length, 4);
});

test("a work's card names it, who made it and when, its shelves and its counts", () => {
  const { drawn, shape } = recorder();
  workCard(
    { title: "ঋগ্ৱেদসংহিতা", english: "The Ṛgveda Saṃhitā", author: "নানা ঋষি", date: "খ্রিস্টপূর্ব ১৫০০", shelf: ["বেদ", "ঋগ্বেদ"], stats: ["১১,১৫৭টি ঋক্", "৩টি সংস্করণ"] },
    shape
  );
  const texts = drawn.map((spec) => spec.text);
  assert.ok(texts.includes("ঋগ্ৱেদসংহিতা"));
  assert.ok(texts.includes("The Ṛgveda Saṃhitā"));
  assert.ok(texts.includes("নানা ঋষি  ·  খ্রিস্টপূর্ব ১৫০০"));
  assert.ok(texts.includes("বেদ › ঋগ্বেদ"));
  assert.ok(texts.includes("১১,১৫৭টি ঋক্   ·   ৩টি সংস্করণ"));
});

test("a section's card names it, says what it holds, and lists its parts", () => {
  const { drawn, shape } = recorder();
  sectionCard({ title: "ইউনিকোড", lines: ["প্রতিটি ইউনিকোড ক্যারেক্টার"], parts: ["ক্যারেক্টার ম্যাপ", "কীলকলিপি"] }, shape);
  const texts = drawn.map((spec) => spec.text);
  assert.deepEqual(texts, ["ইউনিকোড", "প্রতিটি ইউনিকোড ক্যারেক্টার", "ক্যারেক্টার ম্যাপ   ·   কীলকলিপি"]);
});
