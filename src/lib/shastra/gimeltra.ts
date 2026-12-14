/**
 * Gimeltra, the transliteration between Semitic scripts in Aksharamukha's Python package (aksharamukha/gimeltra.py,
 * after Adam Twardoch's gimeltra, MIT), ported for the two scripts the library needs: Samaritan and Hebrew.
 * As there: the source's marks are dropped when either script isn't one that writes vowels (Samaritan isn't), the
 * letters go to Latin and from Latin to the target, a Latin letter the target hasn't is first simplified (v to b,
 * ḵ to k), and the target's final forms are put at the ends of words. Its tables are gimeltra-maps.ts.
 *
 * One change: Gimeltra's Latin b, k and p are hard, so its Hebrew for them has a dagesh (בּ, כּ, פּ). From
 * Samaritan, which writes no vowels or dagesh, that would mark every ב and כ; it's left off, so that the Hebrew
 * is consonants only, as the Samaritan is.
 */
import { HebrLatn, LatnHebr, LatnSamr, SamrLatn, finaHebr, finaSamr, simplify } from "./gimeltra-maps.ts";

export type GimeltraScript = "Samr" | "Hebr";

const TO_LATIN: Record<GimeltraScript, Record<string, string>> = { Samr: SamrLatn, Hebr: HebrLatn };
const FROM_LATIN: Record<GimeltraScript, Record<string, string>> = { Samr: LatnSamr, Hebr: LatnHebr };
const FINAL: Record<GimeltraScript, Record<string, string>> = { Samr: finaSamr, Hebr: finaHebr };
// gimeltra.py's self.vocalized: the scripts that write vowels. Of these two, Hebrew.
const VOCALIZED = new Set<GimeltraScript>(["Hebr"]);

const replaceAll = (text: string, from: string, to: string) => text.split(from).join(to);
const longestFirst = (table: Record<string, string>) => Object.keys(table).sort((a, b) => b.length - a.length);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** _preprocess: without vowels on either side, the text decomposed and its marks dropped (but U+05C4, U+0308). */
function preprocess(text: string, from: GimeltraScript, to: GimeltraScript): string {
  if (VOCALIZED.has(from) && VOCALIZED.has(to)) return text;
  return text.normalize("NFD").replace(/(?![ׄ̈])\p{M}/gu, "");
}

/** _to_latin: each letter (longest first) by its Latin. */
function toLatin(text: string, from: GimeltraScript): string {
  const table = TO_LATIN[from];
  return longestFirst(table).reduce((out, char) => replaceAll(out, char, table[char]), text);
}

/** _from_latin: the Latin letters the target hasn't simplified, in the table's order, then each by the target's. */
function fromLatin(text: string, to: GimeltraScript): string {
  const table = FROM_LATIN[to];
  const chars = longestFirst(table);
  const missing = Object.keys(simplify).filter((char) => !(char in table));
  let out = text;
  for (const char of missing) {
    if (missing.includes("̽") && simplify[char].includes("̽")) {
      out = replaceAll(out, char, simplify[char]);
      out = replaceAll(out, "̽", simplify["̽"]);
    } else out = replaceAll(out, char, simplify[char]);
  }
  return chars.reduce((result, char) => replaceAll(result, char, table[char]), out);
}

/** _postprocess: a letter's final form at the end of a word, and back where marks and a letter follow it. */
function postprocess(text: string, to: GimeltraScript): string {
  let out = text;
  for (const [plain, final] of Object.entries(FINAL[to])) {
    const p = escape(plain);
    out = out.replace(new RegExp(`(\\p{L})(\\p{M}*?)(${p})(\\p{M}*?)([^\\p{L}])`, "gu"), `$1$2${final}$4$5`);
    out = out.replace(new RegExp(`(\\p{L})(\\p{M}*?)(${p})(\\p{M}*?)$`, "gu"), `$1$2${final}$4`);
    out = out.replace(new RegExp(`(${escape(final)})(\\p{M}+)(\\p{L})`, "gu"), `${plain}$2$3`);
  }
  return out;
}

/** Text in one of the two scripts, in the other, as Gimeltra writes it (but for the dagesh, above). */
export function gimeltra(text: string, from: GimeltraScript, to: GimeltraScript): string {
  if (from === to) return text;
  let out = fromLatin(toLatin(preprocess(text, from, to), from), to);
  if (to === "Hebr" && !VOCALIZED.has(from)) out = out.replace(/ּ/g, "");
  return postprocess(out, to);
}

/** Samaritan in Hebrew square letters (ࠁࠓࠀࠔࠉࠕ: בראשית). */
export const samaritanToHebrew = (text: string) => gimeltra(text, "Samr", "Hebr");

/** Hebrew in Samaritan letters (בראשׁית: ࠁࠓࠀࠔࠉࠕ). */
export const hebrewToSamaritan = (text: string) => gimeltra(text, "Hebr", "Samr");
