import assert from "node:assert/strict";
import { test } from "node:test";
import type { PratnakoshaEntry } from "@/types/pratnakosha";
import { entryForms, formCharacters, isNfc } from "./entryForms.ts";

const entry = {
  headword: {
    target_script: { text: "সারা", transliteration: "Sārā" },
    source_script: { text: "שָׂרָה", lang: "he", script: "Hebr", transliteration: "Śārā" },
    orthography: { variants: [{ text: "সারাহ", type: "alternative_standard", script: "Beng" }, { text: "সারা", type: "historical", script: "Beng" }] },
  },
  etymological_trajectories: [
    {
      transmission_path: [
        { language: "Proto-Semitic", script_iso: "Latn", form: "*śarr-" },
        { language: "Hebrew", script_iso: "Hebr", form: "שָׂרָה" },
        { language: "Arabic", script_iso: "Arab", form: "س-ر-ر", root: true, parts: [[{ language: "Arabic", script_iso: "Arab", form: "سارة" }]] },
        { language: "English", script_iso: "Latn", form: "Sarah" },
      ],
    },
  ],
} as unknown as PratnakoshaEntry;

test("entryForms gathers each distinct form beyond plain ASCII, parts included", () => {
  const forms = entryForms(entry);
  assert.deepEqual(
    forms.map((form) => [form.role, form.text]),
    [
      ["headword", "সারা"],
      ["source", "שָׂרָה"],
      ["variant", "সারাহ"],
      ["stage", "*śarr-"],
      ["stage", "س-ر-ر"],
      ["stage", "سارة"],
    ]
  );
  assert.equal(forms[3].language, "Proto-Semitic");
  assert.equal(forms[4].script, "Arab");
});

test("entryForms also gathers sound-alikes, false etymologies, cognates and confusable names, with their trees", () => {
  const forms = entryForms({
    ...entry,
    headword: { ...entry.headword, orthography: { ...entry.headword.orthography, confused_with: [{ text: "শারা" }] } },
    sound_alikes: [
      {
        language: "Persian",
        lang: "fa",
        script: "Aran",
        forms: [{ text: "سمیرا" }],
        transmission_path: [{ language: "Akkadian", lang_iso: "akk", script_iso: "Xsux", form: "𒊩𒊓𒄠𒈬𒊏𒆳" }],
      },
    ],
    pseudo_etymology: {
      branches: [{ lang: "sa", script: "Beng", forms: [{ text: "ঈশা" }], transmission_path: [{ language: "Vedic Sanskrit", script_iso: "Beng", form: "ঈষ্" }] }],
    },
    cognates_and_parallels: [{ lang: "akk", script: "Xsux", term: "𒊩𒈗" }, { lang: "la", script: "Latn", term: "sarra" }],
  } as unknown as PratnakoshaEntry);
  assert.deepEqual(
    forms.slice(6).map((form) => [form.role, form.text, form.language ?? form.lang]),
    [
      ["sound_alike", "سمیرا", "Persian"],
      ["sound_alike", "𒊩𒊓𒄠𒈬𒊏𒆳", "Akkadian"],
      ["false_etymology", "ঈশা", "sa"],
      ["false_etymology", "ঈষ্", "Vedic Sanskrit"],
      ["cognate", "𒊩𒈗", "akk"],
      ["confused", "শারা", undefined],
    ]
  );
});

test("entryForms copes with an entry that has no etymology or variants", () => {
  const bare = { headword: { target_script: { text: "মাহিন" }, source_script: { text: "" }, orthography: {} }, etymological_trajectories: [] } as unknown as PratnakoshaEntry;
  assert.deepEqual(entryForms(bare).map((form) => form.text), ["মাহিন"]);
});

test("formCharacters drops the dictionary's notation and keeps combining marks", () => {
  assert.deepEqual(formCharacters("*śarr-"), [0x15b, 0x61, 0x72, 0x72]);
  assert.deepEqual(formCharacters("س-ر-ر"), [0x633, 0x631, 0x631]);
  assert.deepEqual(formCharacters("সারা"), [0x9b8, 0x9be, 0x9b0, 0x9be]);
  assert.deepEqual(formCharacters("अ॑"), [0x905, 0x951]);
  assert.deepEqual(formCharacters("𓂋𓏏"), [0x1308b, 0x133cf]);
});

test("isNfc tells a decomposed form apart", () => {
  assert.equal(isNfc("ś"), true);
  assert.equal(isNfc("ś"), false);
});
