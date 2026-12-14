import assert from "node:assert/strict";
import { test } from "node:test";
import { ORTHOGRAPHIES, designNotes, fontLanguageOverride, openTypeLanguageTag, scriptCode } from "./hyperglot.ts";

test("OpenType tags, by two- or three-letter code", () => {
  assert.equal(openTypeLanguageTag("sa"), "SAN ");
  assert.equal(openTypeLanguageTag("san"), "SAN ");
  assert.equal(openTypeLanguageTag("bn-BD"), "BEN ");
  assert.equal(openTypeLanguageTag("pi"), "PAL ");
  assert.equal(openTypeLanguageTag("he"), "IWR ");
  assert.equal(openTypeLanguageTag("gez"), "GEZ ");
  assert.equal(openTypeLanguageTag("cop"), "COP ");
  assert.equal(openTypeLanguageTag("xx"), undefined);
});

test("every copied orthography's script has an ISO 15924 code", () => {
  for (const [iso, language] of Object.entries(ORTHOGRAPHIES)) {
    for (const { script } of language.orthographies) assert.ok(scriptCode(script), `${iso}: ${script}`);
  }
});

test("design notes are kept only for scripts the site has a font for", () => {
  assert.ok(designNotes("Deva").some((note) => note.languages.includes("san") && note.alternates?.includes("श")));
  assert.ok(designNotes("Beng").length > 0);
  assert.deepEqual(designNotes("Latn"), []);
});

test("an on-demand font's lang attribute keeps the text's own language system", () => {
  // Ge'ez in the Ethiopic font, whose lang is Amharic's; Pali in the Sinhala font.
  assert.equal(fontLanguageOverride("gez", "am"), '"GEZ "');
  assert.equal(fontLanguageOverride("pi", "si"), '"PAL "');
  // The attribute already says it, or OpenType has no tag for the text's language.
  assert.equal(fontLanguageOverride("sa", "sa"), undefined);
  assert.equal(fontLanguageOverride("zh", "zh-Hant"), undefined);
  assert.equal(fontLanguageOverride("lzh", "zh-Hant"), undefined);
  assert.equal(fontLanguageOverride(undefined, "am"), undefined);
});
