import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { PratnakoshaEntry } from "@/types/pratnakosha";
import { groupByInitial, languageIndex, linkedFrom, originIndex, originLanguage, rootIndex } from "./catalog.ts";

function entry(slug: string, bn: string, lines: object[]): PratnakoshaEntry {
  return {
    slug,
    headword: { target_script: { text: bn }, latin_script: slug },
    etymological_trajectories: lines,
  } as unknown as PratnakoshaEntry;
}

const line = (root: string, stages: Array<[string, string]>, status = "primary_valid") => ({
  status,
  root_family: root,
  transmission_path: stages.map(([lang_iso, form]) => ({ lang_iso, form })),
});

describe("groupByInitial", () => {
  test("follows Bengali alphabetical order, not code point order", () => {
    const rows = ["হিয়া", "সারা", "অর্যমন্", "ক্ষমা", "কমল", "আলো"].map((bn) => ({ bn }));
    assert.deepEqual(
      groupByInitial(rows).map((group) => group.letter),
      ["অ", "আ", "ক", "স", "হ"]
    );
  });
  test("files a conjunct under its first letter, and skips blank names", () => {
    const groups = groupByInitial([{ bn: "প্রিয়া" }, { bn: "পরী" }, { bn: "" }]);
    assert.deepEqual(groups.map((group) => [group.letter, group.rows.length]), [["প", 2]]);
  });
});

describe("originLanguage", () => {
  test("skips reconstructed stages", () => {
    assert.equal(originLanguage(line("x", [["ine-pro", "*ḱerd-"], ["sa", "हृदय"], ["bn", "হিয়া"]]) as never), "sa");
  });
  test("skips a starred form in an attested language", () => {
    assert.equal(originLanguage(line("x", [["pal", "*sārāg"], ["fa", "سارا"]]) as never), "fa");
  });
});

describe("the indexes", () => {
  const entries = [
    entry("sara", "সারা", [
      line("*ś-r-r", [["sem-pro", "*śarrat-"], ["hbo", "שָׂרָה"]]),
      line("*ser-", [["ine-pro", "*ser-"], ["sa", "सार"]]),
    ]),
    entry("hiya", "হিয়া", [
      line("*ḱerd-", [["ine-pro", "*ḱerd-"], ["sa", "हृदय"]]),
      line("rejected", [["ar", "هِيَ"]], "folk_conflation"),
    ]),
  ];
  test("a name with two origins appears under both", () => {
    assert.deepEqual(
      originIndex(entries).map((group) => [group.code, group.names.map((name) => name.slug)]),
      [["sa", ["সারা", "হিয়া"].map((bn) => (bn === "সারা" ? "sara" : "hiya"))], ["hbo", ["sara"]]]
    );
  });
  test("rejected lines are left out", () => {
    assert.ok(!languageIndex(entries).some((group) => group.code === "ar"));
    assert.ok(!rootIndex(entries).some((group) => group.root === "rejected"));
  });
  test("roots sort as if the star weren't there", () => {
    assert.deepEqual(rootIndex(entries).map((group) => group.root), ["*ḱerd-", "*ś-r-r", "*ser-"].sort((a, b) => a.replace("*", "").toLowerCase().localeCompare(b.replace("*", "").toLowerCase())));
  });
});

test("linkedFrom finds entries that name this one, unless it lists them back", () => {
  const make = (slug: string, cognates: string[]) =>
    ({
      slug,
      headword: { target_script: { text: slug }, latin_script: slug },
      cognates_and_parallels: cognates.map((entry_slug) => ({ entry_slug })),
    }) as unknown as PratnakoshaEntry;
  const moon = make("moon", ["sun"]);
  const star = make("star", ["moon"]);
  const sun = make("sun", ["moon"]);
  assert.deepEqual(linkedFrom([moon, star, sun], moon).map((name) => name.slug), ["star"]);
});

test("a bound part files under its letter, not its hyphen", () => {
  const groups = groupByInitial([{ bn: "-আল" }, { bn: "আকাশ" }]);
  assert.deepEqual(groups.map((group) => group.letter), ["আ"]);
  assert.equal(groups[0].rows.length, 2);
});
