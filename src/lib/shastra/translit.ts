/**
 * Transliterations worked out from the texts as they're read, rather than stored: Tamil and Gurmukhi into Bengali
 * script and into the roman letters of ISO 15919, and Tibetan into Bengali script, by Aksharamukha's rules (aksharamukha.ts, ported from its Python
 * package); Geʿez into roman letters (ethiopic.ts). The reader offers them as layers, columns of their own beside the original (see `layersOf`), and the
 * build writes Tamil names with them.
 */
import { aksharamukha } from "./aksharamukha.ts";
import { ethiopicToLatin } from "./ethiopic.ts";
import { samaritanToHebrew } from "./gimeltra.ts";
import type { ShastraVersion, VersionLayer } from "./types.ts";

export type LayerTarget = "beng" | "latn" | "hebr";

/** Tamil in Bengali script (কটবুল়্ বাষ়্ত্তু) or ISO 15919 (kaṭavuḷ vāḻttu), as Aksharamukha writes them. */
export function tamilTo(text: string, target: LayerTarget): string {
  return aksharamukha(text, "Tamil", target === "beng" ? "Bengali" : "ISO");
}

/** Gurmukhi in Bengali script (সতি নামু) or ISO 15919 (sati nāmu), as Aksharamukha writes them. */
export function gurmukhiTo(text: string, target: LayerTarget): string {
  return aksharamukha(text, "Gurmukhi", target === "beng" ? "Bengali" : "ISO");
}

/** A layer's text from its version's: the transliteration, or, for Sanskrit, left to the reader's script choice. */
export function transliterate(script: string, text: string, target: LayerTarget): string {
  if (script === "Taml") return tamilTo(text, target);
  if (script === "Guru") return gurmukhiTo(text, target);
  if (script === "Tibt") return tibetanTo(text, target);
  if (script === "Ethi" && target === "latn") return ethiopicToLatin(text);
  if (script === "Samr" && target === "hebr") return samaritanToHebrew(text);
  return text;
}

/**
 * Tibetan in Bengali script, as Aksharamukha writes it: letter by letter, as an Indic script, each syllable apart
 * (the tsheg a space) and every letter written, prefixes and suffixes too (བསམ་གཏན: বসম গতন).
 */
export function tibetanTo(text: string, target: LayerTarget): string {
  return aksharamukha(text, "Tibetan", target === "beng" ? "Bengali" : "ISO");
}

/**
 * The layers a work's versions can be read with, generated rather than stored and off until a reader adds them:
 * Tamil and Gurmukhi in Bengali script and in roman letters; Sanskrit and Pali, which the reader's script choice
 * shows in Bengali script or Devanagari, in IAST beside it; Tibetan, an original or a translation (the Caryāpada's), in Bengali script; Samaritan in
 * Hebrew square letters (Gimeltra, gimeltra.ts); and Geʿez in roman letters.
 */
export function layersOf(versions: ShastraVersion[]): ShastraVersion[] {
  return versions.flatMap((version): ShastraVersion[] => {
    const layer = (to: VersionLayer, label: { bn: string; en: string }): ShastraVersion => ({
      ...version,
      id: `${version.id}~${to.to}`,
      label,
      hidden: true,
      original: false,
      layer: to,
    });
    if (version.script === "Tibt") return [layer({ of: version.id, to: "beng" }, { bn: `${version.label.bn}, বাংলা লিপিতে`, en: `${version.label.en} in Bengali script` })];
    if (version.script === "Samr") return [layer({ of: version.id, to: "hebr" }, { bn: `${version.label.bn}, হিব্রু হরফে`, en: `${version.label.en} in Hebrew letters` })];
    if (!version.original) return [];
    if (version.script === "Ethi") return [layer({ of: version.id, to: "latn" }, { bn: `${version.label.bn}, রোমান হরফে`, en: `${version.label.en}, romanised` })];
    if (version.sanskrit) {
      return [layer({ of: version.id, to: "other" }, { bn: `${version.label.bn}, রোমান হরফে (IAST)`, en: `${version.label.en}, in IAST` })];
    }
    if (version.script !== "Taml" && version.script !== "Guru") return [];
    return [
      layer({ of: version.id, to: "beng" }, { bn: `${version.label.bn}, বাংলা লিপিতে`, en: `${version.label.en} in Bengali script` }),
      layer({ of: version.id, to: "latn" }, { bn: `${version.label.bn}, রোমান হরফে`, en: `${version.label.en}, romanised (ISO 15919)` }),
    ];
  });
}
