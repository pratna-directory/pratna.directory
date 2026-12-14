/**
 * Text folded for searching প্রত্নশাস্ত্র: what a search ignores, taken away, so a query finds a word however it's
 * marked or written. Everything loses its marks (accents, vowel points, cantillation, harakat, Vedic accents),
 * case and punctuation, and ends as words between single spaces, with a space at each end so a whole word can be
 * looked for as " word ". Sanskrit and Pali go further: from Devanagari (or Bengali script, in a query) into IAST,
 * then without diacritics (ś, ṣ and s are all s, ṃ is m, long vowels short), and with v and b as one letter, since
 * Bengali writes both ব. So धर्मक्षेत्रे, ধর্মক্ষেত্রে, dharmakṣetre and dharmaksetre all fold to dharmaksetre.
 */
import { devaToIast } from "./indic.ts";

const MARKS = /\p{M}+/gu;
// The Brahmic scripts' vowel signs and viramas are marks too, but their words are written with them (প্রত্ন is not
// পরতন, nor குறள் கறள்): they stay, from Devanagari to Sinhala and in Thai, Lao, Tibetan, Myanmar and Khmer. Devanagari's
// Vedic accents (॑ ॒ ॓ ॔) go, as accents do everywhere.
const ABUGIDA_MARK = /[\u0900-\u0950\u0955-\u0DFF\u0E00-\u0FFF\u1000-\u109F\u1780-\u17FF]/u;
// The joiners that pick a conjunct's form (র‍্য), which aren't letters: dropped, so they don't split a word.
const JOINERS = /[\u200C\u200D]/g;
const NOT_WORD = /[^\p{L}\p{M}\p{N}]+/gu;

/** Any text: no marks (but the Brahmic scripts'), no case, words between single spaces, a space at each end. */
export function foldPlain(text: string): string {
  const folded = text
    .normalize("NFD")
    .replace(JOINERS, "")
    .replace(MARKS, (marks) => [...marks].filter((mark) => ABUGIDA_MARK.test(mark)).join(""))
    .toLowerCase()
    // Greek final sigma; Arabic alif wasla, alif maqsura and the tatweel that only stretches a line.
    .replace(/ς/g, "σ")
    .replace(/ٱ/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ـ/g, "")
    .replace(NOT_WORD, " ")
    .trim();
  return folded ? ` ${folded} ` : " ";
}

/** Romanised Sanskrit or Pali (IAST): folded, with v and b as one. */
export function foldRoman(text: string): string {
  return foldPlain(text).replace(/v/g, "b");
}

/** Sanskrit in Devanagari, by way of IAST. */
export function foldIndic(deva: string): string {
  return foldRoman(devaToIast(deva));
}

/** Bengali-script Sanskrit or Pali, as a query is typed, back into Devanagari, undoing devaToBeng. */
export function bengaliToDeva(text: string): string {
  let out = "";
  for (const char of text) {
    const cp = char.codePointAt(0)!;
    if (cp < 0x0980 || cp > 0x09ff) out += char;
    else if (char === "ৱ") out += "व";
    else if (char === "ৰ") out += "र";
    else if (char === "য়") out += "य";
    else if (char === "ড়") out += "ड़";
    else if (char === "ঢ়") out += "ढ़";
    else if (char === "ৎ") out += "त्";
    else out += String.fromCodePoint(cp - 0x80);
  }
  // য় written as য with a nukta.
  return out.replace(/य़/g, "य");
}

const BENGALI = /[ঀ-৿]/;
const DEVANAGARI = /[ऀ-ॿ]/;

/**
 * A query's word or phrase, folded both ways: `indic` to match Sanskrit and Pali (from Bengali script, Devanagari
 * or IAST alike), `plain` to match everything else. Without the padding spaces, so it matches inside a word, as
 * it must for Sanskrit compounds and sandhi; `whole` pads it, for whole words only.
 */
export function foldQuery(text: string, whole = false): { indic: string; plain: string } {
  const indic = BENGALI.test(text) ? foldIndic(bengaliToDeva(text)) : DEVANAGARI.test(text) ? foldIndic(text) : foldRoman(text);
  const plain = foldPlain(text);
  return whole ? { indic, plain } : { indic: indic.trim(), plain: plain.trim() };
}
