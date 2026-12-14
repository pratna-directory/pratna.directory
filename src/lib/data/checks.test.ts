import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { checkEntry, type CheckContext, untranslated } from "./checks.ts";

const REGISTERS = path.join(process.cwd(), "data", "registers");
// The dictionary's entries (data/registers) aren't in this repository; the tests that read them skip without them.
const NO_DATA = !fs.existsSync(REGISTERS) && "needs data/registers";
const entries = (NO_DATA ? [] : fs.readdirSync(REGISTERS))
  .map((file) => [file, JSON.parse(fs.readFileSync(path.join(REGISTERS, file), "utf8"))] as const);

// The chapters as built (content/shastra), to check an attestation's link into প্রত্নশাস্ত্র leads somewhere.
const SHASTRA = path.join(process.cwd(), "content", "shastra");
const shastraChapter = (work: string, ref: string[]) => {
  const file = path.join(SHASTRA, work, "chapters", `${ref.join("-")}.json`);
  return /^[a-z0-9-]+$/.test(work) && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
};

// Without the library (this repository leaves it out), links into it are checked for their form only, as the admin does.
const HAS_LIBRARY = fs.existsSync(SHASTRA) && fs.readdirSync(SHASTRA, { withFileTypes: true }).some((entry) => entry.isDirectory());
// The checks' own tests change a sound entry, tansu.json, which this repository doesn't have.
const NO_BASE = !entries.some(([file]) => file === "tansu.json") && "needs data/registers/tansu.json";

const context: CheckContext = {
  slugs: new Set(entries.map(([, entry]) => entry.slug)),
  publishedSlugs: new Set(entries.filter(([, entry]) => entry.published !== false).map(([, entry]) => entry.slug)),
  shastraChapter: HAS_LIBRARY ? shastraChapter : undefined,
};

test("an attestation's link into প্রত্নশাস্ত্র is checked: its form, its chapter, its verse", { skip: NO_DATA || (!HAS_LIBRARY && "needs content/shastra") }, () => {
  const withLink = (shastra: string) => ({ ...entries[0][1], attestations: [{ ...entries[0][1].attestations?.[0], source: { title: "x", reference: "x", century_ce: 1, shastra } }] });
  const messages = (shastra: string) => checkEntry(withLink(shastra), { ...context, shastraChapter }).filter((problem) => problem.path.includes("shastra")).map((problem) => problem.message);
  assert.deepEqual(messages("rigveda/1/123#4"), []);
  assert.deepEqual(messages("quran/69#21"), []);
  assert.match(messages("Rigveda 1.123.4")[0], /isn't a passage/);
  assert.match(messages("rigveda/11/1#1")[0], /no chapter/);
  assert.match(messages("rigveda/1/123#99")[0], /no verse 99/);
  // As you type, without the chapters, only the form.
  assert.deepEqual(checkEntry(withLink("rigveda/11/1#1"), { ...context, shastraChapter: undefined }).filter((problem) => problem.path.includes("shastra")), []);
});

describe("the entries", { skip: NO_DATA }, () => {
  for (const [file, entry] of entries) {
    test(`${file} passes the entry checks`, () => {
      const errors = checkEntry(entry, context).filter((problem) => problem.level === "error");
      assert.deepEqual(errors.map((problem) => problem.message), []);
    });
  }
});

test("every script code in the entries has a font", { skip: NO_DATA }, () => {
  const unknown = entries.flatMap(([file, entry]) =>
    checkEntry(entry, context)
      .filter((problem) => problem.message.includes("has no font set up"))
      .map((problem) => `${file}: ${problem.message}`)
  );
  assert.deepEqual(unknown, []);
});

describe("the checks", { skip: NO_DATA || NO_BASE }, () => {
  const [, base] = entries.find(([file]) => file === "tansu.json")!;
  const errorsFor = (change: (entry: typeof base) => void) => {
    const entry = structuredClone(base);
    change(entry);
    return checkEntry(entry, context)
      .filter((problem) => problem.level === "error")
      .map((problem) => problem.message);
  };

  test("a sound entry passes", () => assert.deepEqual(errorsFor(() => {}), []));

  test("Roman spellings are refused as variants", () => {
    assert.equal(errorsFor((entry) => entry.headword.orthography.variants.push({ text: "Tansu" })).length, 1);
    // The inverted comma that marks an Arabic ʿayn is allowed, inside a Bengali spelling only.
    assert.equal(errorsFor((entry) => entry.headword.orthography.variants.push({ text: "শা‘ইরা" })).length, 0);
    assert.equal(errorsFor((entry) => entry.headword.orthography.variants.push({ text: "‘" })).length, 1);
  });

  test("a form's letters must match its script code", () => {
    const tagged = (term: string, script: string) =>
      errorsFor((entry) => (entry.cognates_and_parallels = [{ lang: "ae", script, term, meaning: "x", meaning_bn: "x", relationship: "direct_cognate" }]));
    assert.equal(tagged("Airyaman", "Phli").length, 1);
    assert.deepEqual(tagged("𐬀𐬌𐬭𐬌𐬌𐬀𐬨𐬀𐬥", "Avst"), []);
    assert.deepEqual(tagged("*airyaman-", "Latn"), []);
  });

  test("names it can be confused with are in Bengali, with a sound slug", () => {
    const add = (name: object) => errorsFor((entry) => (entry.headword.orthography.confused_with = [name]));
    assert.deepEqual(add({ text: "শাকিব", entry_slug: "shakib" }), []);
    assert.equal(add({ text: "Shakib" }).length, 1);
    assert.equal(add({ text: "শাকিব", entry_slug: "Shakib!" }).length, 1);
    assert.equal(add({ text: "তানসু", entry_slug: "tansu" }).length, 1);
  });

  test("a sound-alike's stages are checked like an etymology's", () => {
    const stage = { language: "Made-up", lang_iso: "xx-made-up", script_iso: "Latn", form: "x" };
    assert.equal(errorsFor((entry) => (entry.sound_alikes = [{ forms: [], transmission_path: [stage] }])).length, 1);
    assert.equal(
      errorsFor((entry) => (entry.sound_alikes = [{ forms: [], transmission_path: [{ ...stage, lang_iso: "sa", linked_entry: "nowhere" }] }])).length,
      1
    );
  });

  test("a script code with no font gets a note, without stopping a save", () => {
    const entry = structuredClone(base);
    entry.headword.source_script.script = "arab";
    const problems = checkEntry(entry, context);
    assert.deepEqual(problems.map((problem) => [problem.level, problem.path.join(".")]), [["warning", "headword.source_script.script"]]);
    entry.headword.source_script.script = "Ugar";
    entry.headword.source_script.text = "𐎎𐎍𐎋";
    assert.deepEqual(checkEntry(entry, context), []);
  });

  test("links must lead to an entry", () => {
    assert.equal(errorsFor((entry) => (entry.editorial_verdict.summary.en = "See [[nowhere|x]].")).length, 1);
  });

  test("a compound needs its parts", () => {
    assert.ok(errorsFor((entry) => entry.etymological_trajectories.pop()).length > 0);
  });

  test("unknown language codes are refused", () => {
    assert.equal(errorsFor((entry) => (entry.headword.source_script.lang = "xx-made-up")).length, 1);
  });

  test("an IPA is needed for the sound figures", () => {
    assert.equal(errorsFor((entry) => (entry.phonetics.target.ipa = "")).length, 1);
  });

  test("only one attestation is the earliest", () => {
    const attestation = { source: { century_ce: 900 }, earliest: true };
    assert.equal(errorsFor((entry) => entry.attestations.push(attestation, { ...attestation })).length, 1);
  });

  test("links to an unpublished entry are a warning, not an error", () => {
    const entry = structuredClone(base);
    entry.editorial_verdict.summary.en = "See [[sara|Sara]].";
    const problems = checkEntry(entry, { ...context, publishedSlugs: new Set() });
    assert.deepEqual(problems.map((problem) => problem.level), ["warning"]);
  });
});

describe("where problems are", { skip: NO_DATA || NO_BASE }, () => {
  const [, base] = entries.find(([file]) => file === "tansu.json")!;
  const pathsFor = (change: (entry: typeof base) => void) => {
    const entry = structuredClone(base);
    change(entry);
    return checkEntry(entry, context).map((problem) => problem.path);
  };

  test("a problem names the field it's about", () => {
    assert.deepEqual(pathsFor((entry) => (entry.headword.latin_script = "")), [["headword", "latin_script"]]);
  });

  test("a bad code deep in a stage is placed at that stage", () => {
    assert.deepEqual(
      pathsFor((entry) => (entry.etymological_trajectories[1].transmission_path[2].lang_iso = "xx")),
      [["etymological_trajectories", 1, "transmission_path", 2, "lang_iso"]]
    );
  });
});

describe("Bengali beside English", () => {
  test("untranslated finds English text whose Bengali twin is blank, and only in the fields that have one", () => {
    const entry = {
      headword: { gender_usage: { tendency: "A female name.", tendency_bn: "" }, orthography: { variants: [{ text: "ক", type: "historical", note: "Old." }] } },
      definitions: { en: { lexical: [{ gloss: "Dawn." }] } },
      etymological_trajectories: [{ transmission_path: [{ language: "Sanskrit", form: "অহনা", gloss: "dawn", gloss_bn: "ঊষা" }, { language: "Sanskrit", form: "x", gloss: "day" }] }],
      cognates_and_parallels: [{ term: "x", meaning: "day", relationship: "direct_cognate" }],
      attestations: [{ lexicographical_comment: "From a hymn.", lexicographical_comment_bn: "এক সূক্ত থেকে।" }],
    };
    assert.deepEqual(
      untranslated(entry).map(([path, field]) => [...path, field].join(".")),
      [
        "headword.gender_usage.tendency",
        "headword.orthography.variants.0.note",
        "etymological_trajectories.0.transmission_path.1.gloss",
        "cognates_and_parallels.0.meaning",
      ]
    );
  });

  test("every entry has Bengali wherever it has English", { skip: NO_DATA }, () => {
    for (const [file, entry] of entries) assert.deepEqual(untranslated(entry), [], file);
  });
});
