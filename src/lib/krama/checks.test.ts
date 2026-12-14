import assert from "node:assert/strict";
import { test } from "node:test";
import {
  collapseIndianNumbers,
  compileContent,
  countBnSentences,
  countEnSentences,
  countWords,
  extractNumbers,
  findBannedTerms,
  lintContent,
  lintEvent,
  stripAllowed,
} from "./checks.ts";
import { readBannedTerms, readRawContent } from "./load.ts";
import type { CompiledEvent } from "./types.ts";

// ---------- every file in data/krama ----------

const { content, issues } = compileContent(readRawContent());
const lint = lintContent(content, readBannedTerms());

test("data/krama has no errors", () => {
  const errors = [...issues, ...lint].filter((issue) => issue.level === "error");
  assert.deepEqual(errors.map((issue) => `${issue.rule} ${issue.file ?? issue.id} ${issue.field ?? ""}: ${issue.message}`), []);
});

// The events (data/krama/events) aren't in this repository; without them there is nothing to order.
test("the events are in date order, each in an epoch and citing known sources", { skip: !content.events.length && "needs data/krama/events" }, () => {
  assert.ok(content.events.length > 0);
  const epochs = new Set(content.epochs.map((epoch) => epoch.id));
  const sources = new Set(content.sources.map((source) => source.id));
  content.events.forEach((event, index) => {
    if (index) assert.ok(content.events[index - 1].sortKey <= event.sortKey);
    assert.ok(epochs.has(event.epochId), `${event.id} has no epoch`);
    for (const source of event.sources) assert.ok(sources.has(source), `${event.id} cites unknown ${source}`);
  });
});

test("the epochs tile the axis", () => {
  for (let index = 1; index < content.epochs.length; index++) assert.equal(content.epochs[index].startYear, content.epochs[index - 1].endYear);
});

// ---------- the shapes ----------

const base = {
  id: "assembly-vote",
  date: { start: { year: 1971, month: 3, day: 7 }, display: { en: "7 March 1971", bn: "৭ মার্চ ১৯৭১" } },
  domain: "polity_law",
  tags: ["test"],
  headline: { en: "Assembly adopts resolution", bn: "পরিষদে প্রস্তাব গৃহীত" },
  record: { en: "The assembly adopted it.", bn: "পরিষদ এটি গ্রহণ করে।" },
  sources: ["src"],
};
const raw = (event: unknown) => ({
  epochs: [{ id: "republic", startYear: 1971, endYear: 2030, title: { en: "R", bn: "র" }, period: { en: "R", bn: "র" }, evidence: { basis: "archival", text: { en: "R", bn: "র" } } }],
  domains: [{ id: "polity_law", label: { en: "P", bn: "প" }, short: { en: "P", bn: "প" } }],
  sources: [{ file: "data/krama/sources/src.json", data: { id: "src", kind: "statute", title: { en: "S", bn: "স" }, verified: false } }],
  events: [{ file: "data/krama/events/assembly-vote.json", data: event }],
});

test("a well-formed event is taken in", () => {
  const result = compileContent(raw(base));
  assert.deepEqual(result.issues, []);
  assert.equal(result.content.events[0].epochId, "republic");
  assert.equal(result.content.events[0].granularity, "exact_date");
});

test("blank, unknown and impossible fields are turned away", () => {
  const fields = (event: unknown) => compileContent(raw(event)).issues.map((issue) => `${issue.rule} ${issue.field ?? ""}`.trim());
  assert.deepEqual(fields({ ...base, headline: { en: "", bn: "পরিষদে" } }), ["schema headline.en"]);
  assert.deepEqual(fields({ ...base, sourceLin: { en: "x", bn: "x" } }), ["schema sourceLin"]);
  assert.deepEqual(fields({ ...base, date: { ...base.date, start: { year: 1971, month: 2, day: 30 } } }), ["schema date.start"]);
  assert.deepEqual(fields({ ...base, domain: "nowhere" }), ["unknown-domain domain"]);
  assert.deepEqual(fields({ ...base, sources: ["missing"] }), ["unknown-source sources.0"]);
  assert.deepEqual(fields({ ...base, id: "other-name" }), ["filename"]);
  assert.deepEqual(fields({ ...base, date: { ...base.date, start: { year: 1950 } } }), ["outside-epochs date.start"]);
  assert.deepEqual(fields({ ...base, disputed: { metric: { en: "M", bn: "ম" }, claims: [{ source: { en: "A", bn: "ক" }, figure: { en: "1", bn: "১" } }] } }), ["schema disputed.claims"]);
});

// ---------- the register's style ----------

test("sentences are counted past abbreviations, initials and decimals", () => {
  assert.equal(countEnSentences("Lieutenant-General A.A.K. Niazi signed at 16:31. Approximately 93,000 personnel laid down arms."), 2);
  assert.equal(countEnSentences("Maj. Gen. Rao Farman Ali signed. Lt. Gen. Tikka Khan approved."), 2);
  assert.equal(countEnSentences("Weight standardised at 10.8 grams."), 1);
  assert.equal(countEnSentences("c. 450 BCE settlement layers were dated."), 1);
  assert.equal(countEnSentences("No terminal punctuation"), 1);
  assert.equal(countBnSentences("প্রথম বাক্য। দ্বিতীয় বাক্য।"), 2);
  assert.equal(countBnSentences("একটি বাক্য"), 1);
  assert.equal(countWords("United Nations admits Bangladesh as member"), 6);
  assert.equal(countWords("জাতিসংঘের ১৩৮তম সদস্য — বাংলাদেশ"), 4);
});

test("banned words: English as whole words, Bengali with its endings, proper names allowed", () => {
  assert.deepEqual(findBannedTerms("A Historic vote", ["historic"], "en"), ["historic"]);
  assert.deepEqual(findBannedTerms("historical records", ["historic"], "en"), []);
  assert.deepEqual(findBannedTerms("ঐতিহাসিকভাবে স্বীকৃত", ["ঐতিহাসিক"], "bn"), ["ঐতিহাসিক"]);
  assert.deepEqual(findBannedTerms(stripAllowed("Home Ministry files Agartala Conspiracy Case", ["Agartala Conspiracy Case"]), ["conspiracy"], "en"), []);
});

test("figures are read in either language's digits and units", () => {
  assert.equal(collapseIndianNumbers("2 কোটি 20 লক্ষ টাকা"), "22000000 টাকা");
  assert.equal(collapseIndianNumbers("66 সহস্রাধিক নৌকা"), "66000 নৌকা");
  assert.deepEqual(extractNumbers("about 93,000 personnel"), ["93000"]);
  assert.deepEqual(extractNumbers("প্রায় ৯৩,০০০ সেনা"), ["93000"]);
  assert.deepEqual(extractNumbers("২ কোটি ২০ লক্ষ টাকা"), ["22000000"]);
  assert.deepEqual(extractNumbers("22 million rupees"), ["22000000"]);
  assert.deepEqual(extractNumbers("at 16:31 in 1971"), ["1971"]);
});

const compiled = (overrides: Partial<CompiledEvent> = {}): CompiledEvent => ({
  ...base,
  record: { en: "The assembly adopted the resolution by 160 votes.", bn: "পরিষদ ১৬০ ভোটে প্রস্তাবটি গ্রহণ করে।" },
  sortKey: 1971.0307,
  granularity: "exact_date",
  epochId: "republic",
  ...overrides,
});
const banned = { en: ["historic"], bn: ["ঐতিহাসিক"] };

test("a plain record passes, and the style's breaches are named", () => {
  assert.deepEqual(lintEvent(compiled(), banned).filter((issue) => issue.level !== "info"), []);
  const words = lintEvent(compiled({ headline: { en: "Historic resolution adopted", bn: "ঐতিহাসিক প্রস্তাব গৃহীত" } }), banned);
  assert.deepEqual(words.filter((issue) => issue.rule === "banned-term" && issue.level === "error").map((issue) => issue.field).sort(), ["headline.bn", "headline.en"]);
  const figures = lintEvent(compiled({ record: { en: "The assembly adopted the resolution by 160 votes in the 300-seat house.", bn: "পরিষদ ১৬০ ভোটে প্রস্তাবটি গ্রহণ করে।" } }), banned);
  assert.match(figures.find((issue) => issue.rule === "parity-numbers")!.message, /only in English: 300/);
  const long = lintEvent(compiled({ headline: { en: "The assembly formally adopts the long and detailed resolution today", bn: "পরিষদে প্রস্তাব গৃহীত" } }), banned);
  assert.ok(long.some((issue) => issue.rule === "headline-length" && issue.field === "headline.en"));
});
