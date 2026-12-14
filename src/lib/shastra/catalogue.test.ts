import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { AGES, ageOf, filterKey, languageOf, languageTitle, matchesFilter, traditionOf, TRADITIONS } from "./catalogue.ts";
import type { ShastraWork } from "./types.ts";

const DIR = path.join(process.cwd(), "content", "shastra");
const works = fs.existsSync(DIR)
  ? fs
      .readdirSync(DIR)
      .filter((slug) => fs.existsSync(path.join(DIR, slug, "work.json")))
      .map((slug) => JSON.parse(fs.readFileSync(path.join(DIR, slug, "work.json"), "utf8")) as ShastraWork)
      .filter((work) => !work.unlisted)
  : [];

test("every listed work has a tradition the page lists", () => {
  const known = new Set(TRADITIONS.map((tradition) => tradition.id));
  for (const work of works) assert.ok(known.has(traditionOf(work) ?? ""), `${work.slug} has no tradition`);
});

test("a shelf's works share a tradition", () => {
  const byShelf = new Map<string, Set<string>>();
  for (const work of works)
    if (work.shelf?.length) {
      const id = work.shelf[0].id;
      byShelf.set(id, (byShelf.get(id) ?? new Set()).add(traditionOf(work) ?? ""));
    }
  for (const [shelf, traditions] of byShelf) assert.equal(traditions.size, 1, `${shelf}: ${[...traditions].join(", ")}`);
});

test("every listed work's language has a heading", () => {
  for (const work of works) assert.notEqual(languageTitle(languageOf(work)).en, languageOf(work), `${work.slug}: ${languageOf(work)}`);
});

test("ages take a work by its year", () => {
  assert.equal(ageOf({ period: -1500 }), AGES[0].id);
  assert.equal(ageOf({ period: -1000 }), "1000-500-bce");
  assert.equal(ageOf({ period: 610 }), "after-500-ce");
});

test("the filter ignores diacritics and script", () => {
  const rigveda = filterKey(["ঋগ্বেদ সংহিতা", "The Ṛgveda Saṃhitā"]);
  for (const query of ["rigveda", "ṛgveda", "Rgveda", "ঋগ্বেদ", "ঋগ্‌বেদ"]) assert.ok(matchesFilter(rigveda, query), query);
  assert.ok(matchesFilter(filterKey(["The Qurʾān"]), "quran"));
  assert.ok(matchesFilter(filterKey(["The Epic of Gilgameš"]), "gilgamesh epic"));
  assert.ok(!matchesFilter(rigveda, "talmud"));
});
