import assert from "node:assert/strict";
import { test } from "node:test";
import { hebrewToSamaritan, samaritanToHebrew } from "./gimeltra.ts";
import { layersOf, transliterate } from "./translit.ts";
import type { ShastraVersion } from "./types.ts";

test("Hebrew into Samaritan letters and back, as Gimeltra writes them", () => {
  // The edition's Hebrew (Genesis 1:1, with its shin dots): the marks dropped, the letters Samaritan.
  const samaritan = hebrewToSamaritan("בראשׁית ברא אלהים את השׁמים ואת הארץ");
  assert.equal(samaritan, "ࠁࠓࠀࠔࠉࠕ ࠁࠓࠀ ࠀࠋࠄࠉࠌ ࠀࠕ ࠄࠔࠌࠉࠌ ࠅࠀࠕ ࠄࠀࠓࠑ");
  // Back in Hebrew letters, consonants only (no dagesh for b), final forms at the ends of words.
  assert.equal(samaritanToHebrew(samaritan), "בראשית ברא אלהים את השמים ואת הארץ");
  assert.equal(samaritanToHebrew(hebrewToSamaritan("כי טוב מלך ארץ כנען")), "כי טוב מלך ארץ כנען");
});

test("a Samaritan text can be read in Hebrew letters, a column to add", () => {
  const version = { id: "smp", lang: "smp", script: "Samr", direction: "rtl", label: { bn: "শমরীয় পাঠ", en: "Samaritan text" }, original: true } as ShastraVersion;
  const [layer] = layersOf([version]);
  assert.equal(layer.id, "smp~hebr");
  assert.equal(layer.hidden, true);
  assert.equal(transliterate("Samr", "ࠁࠓࠀࠔࠉࠕ", "hebr"), "בראשית");
});
